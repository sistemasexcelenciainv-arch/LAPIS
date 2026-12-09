const { getSupabaseAdmin } = require("./_lib/supabase-admin");

const MAX_REQUEST_BYTES = 2.8 * 1024 * 1024;
const MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";

function parseCookies(req) {
    return Object.fromEntries(
        (req.headers.cookie || "").split(";").map(part => {
            const i = part.indexOf("=");
            if (i < 0) return ["", ""];
            const key = part.slice(0, i).trim();
            const value = part.slice(i + 1).trim();
            try { return [key, decodeURIComponent(value)]; }
            catch { return [key, value]; }
        }).filter(([key]) => key)
    );
}

function readBody(req) {
    let body = req.body;
    if (typeof body === "string") {
        if (Buffer.byteLength(body, "utf8") > MAX_REQUEST_BYTES) {
            throw new Error("REQUEST_TOO_LARGE");
        }
        try { body = JSON.parse(body); }
        catch { return null; }
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) return null;

    if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_REQUEST_BYTES) {
        throw new Error("REQUEST_TOO_LARGE");
    }
    return body;
}

module.exports = async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return res.status(405).json({ error: "Método no permitido." });
    }

    const origin = req.headers.origin;
    if (origin && req.headers.host) {
        try {
            if (new URL(origin).host !== req.headers.host) {
                return res.status(403).json({ error: "Origen no autorizado." });
            }
        } catch {
            return res.status(403).json({ error: "Origen no válido." });
        }
    }

    let body;
    try {
        body = readBody(req);
    } catch (error) {
        if (error.message === "REQUEST_TOO_LARGE") {
            return res.status(413).json({ error: "La imagen es demasiado pesada. Reduce su tamaño e inténtalo de nuevo." });
        }
        return res.status(400).json({ error: "No se pudo leer la solicitud." });
    }

    if (!body) {
        return res.status(400).json({ error: "Solicitud vacía o inválida." });
    }

    const imageDataUrl = typeof body.imageDataUrl === "string"
        ? body.imageDataUrl.trim()
        : "";

    if (
        !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageDataUrl) ||
        imageDataUrl.length > MAX_REQUEST_BYTES
    ) {
        return res.status(400).json({ error: "La imagen debe ser JPEG, PNG o WebP y no superar el tamaño permitido." });
    }

    const sessionToken = parseCookies(req).lapis_access_token;
    if (!sessionToken) {
        return res.status(401).json({ error: "Sesión no encontrada. Inicia sesión nuevamente." });
    }

    const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
    const apiToken = (process.env.CLOUDFLARE_AI_API_TOKEN || "").trim();

    if (!accountId || !apiToken) {
        return res.status(503).json({
            error: "Falta configurar CLOUDFLARE_ACCOUNT_ID o CLOUDFLARE_AI_API_TOKEN en Vercel."
        });
    }

    try {
        const db = getSupabaseAdmin();
        const { data: auth, error: authError } = await db.auth.getUser(sessionToken);

        if (authError || !auth?.user) {
            return res.status(401).json({ error: "La sesión no es válida. Inicia sesión nuevamente." });
        }

        const { data: funcionario, error: funcionarioError } = await db
            .from("funcionarios")
            .select("username, rol, activo")
            .eq("user_id", auth.user.id)
            .maybeSingle();

        if (funcionarioError) throw funcionarioError;
        if (!funcionario || !funcionario.activo) {
            return res.status(403).json({ error: "Usuario no autorizado para utilizar el escáner." });
        }

        const prompt = `Lee esta fotografía de una lápida funeraria y devuelve una ficha estructurada para un sistema de inventario de cementerios.
Prioridades de lectura:
- Transcribe los nombres completos de todas las personas fallecidas, exactamente como aparecen.
- Marca esNN=true y nombre="N.N." solo cuando la placa indique explícitamente N.N., NN, N N o no identificado. No clasifiques nombres reales como N.N.
- Si la placa contiene los encabezados "Noticia Criminal", "Protocolo Necropsia" y "Fecha Necropsia", identifica el número impreso debajo de "Protocolo Necropsia". Cópialo exactamente en textoTranscrito e inscripcionCompleta. No lo confundas con Noticia Criminal, la fecha ni el número de placa.
- No confundas marcas de ubicación como #PA, #GAL o #FIL con nombres ni con el número de protocolo.
- Incluye una persona por objeto en personas. No unas dos nombres en una sola persona.
- Fechas, edad y dedicatoria solo si se ven con claridad. No inventes, corrijas ni completes palabras o números.
- Si un dato es dudoso, conserva lo legible y marca [ilegible] en textoTranscrito.
Devuelve únicamente un objeto JSON válido, sin Markdown, con estas propiedades:
{"textoTranscrito":"","codigoOriginal":"","serialManual":"","estado":"Legible","personas":[{"nombre":"","esNN":false,"identificadorComplementario":"","nacimiento":"","fallecimiento":"","edad":"","dedicatoria":""}],"inscripcionCompleta":""}
Usa cadenas vacías cuando no exista un dato. Usa estado "Parcialmente legible" si algún dato importante no se puede leer con seguridad.`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 45000);

        let cloudflareResponse;
        try {
            cloudflareResponse = await fetch(
                `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${MODEL}`,
                {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${apiToken}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        messages: [
                            { role: "system", content: "Eres un transcriptor documental preciso. Nunca inventes datos." },
                            { role: "user", content: prompt }
                        ],
                        image: imageDataUrl,
                        max_tokens: 700,
                        temperature: 0.1,
                        top_p: 0.2
                    }),
                    signal: controller.signal
                }
            );
        } finally {
            clearTimeout(timeout);
        }

        const result = await cloudflareResponse.json().catch(() => ({}));

        if (!cloudflareResponse.ok || result.success === false) {
            const cloudError = Array.isArray(result.errors)
                ? result.errors.map(item => item.message || item.code).filter(Boolean).join("; ")
                : "";
            const status = cloudflareResponse.status;

            console.error("[LAPIS][Cloudflare OCR] Request failed", {
                status,
                error: cloudError || "Cloudflare API error"
            });

            if (status === 401 || status === 403) {
                return res.status(502).json({
                    error: "Cloudflare rechazó la autorización. Verifica el token y el permiso Workers AI (Leer)."
                });
            }
            if (status === 429) {
                return res.status(429).json({
                    error: "Cloudflare alcanzó temporalmente su límite de uso o capacidad. Inténtalo más tarde."
                });
            }
            if (status === 400 && /agree|license|acceptable use/i.test(cloudError)) {
                return res.status(409).json({
                    error: "Cloudflare requiere aceptar primero la licencia y las condiciones de uso del modelo Llama Vision en su panel."
                });
            }

            return res.status(502).json({
                error: cloudError
                    ? `Workers AI no pudo procesar la imagen: ${cloudError.slice(0, 220)}`
                    : `Workers AI respondió con HTTP ${status}.`
            });
        }

        const modelResult = result.result || {};
        const text = String(
            modelResult.response ||
            modelResult.description ||
            modelResult.output_text ||
            ""
        ).trim();

        if (!text) {
            return res.status(502).json({
                error: "Workers AI respondió, pero no devolvió texto reconocible."
            });
        }

        return res.status(200).json({
            success: true,
            model: MODEL,
            text,
            usage: modelResult.usage || result.usage || null
        });

    } catch (error) {
        if (error.name === "AbortError") {
            return res.status(504).json({
                error: "Cloudflare tardó más de 45 segundos en analizar la imagen. Inténtalo nuevamente."
            });
        }

        console.error("[LAPIS][Cloudflare OCR] Server error", {
            message: error.message,
            code: error.code
        });

        return res.status(500).json({
            error: "No fue posible completar el análisis en la nube."
        });
    }
};

module.exports.config = {
    api: {
        bodyParser: {
            sizeLimit: "3mb"
        }
    }
};
