
const { getSupabaseAdmin } = require("./_lib/supabase-admin");
const { downloadPrivateObject } = require("./_lib/r2-storage");

function getCookies(req) {
    return Object.fromEntries(
        (req.headers.cookie || "")
            .split(";")
            .map(part => {
                const i = part.indexOf("=");
                if (i < 0) return ["", ""];

                const key = part.slice(0, i).trim();
                const value = part.slice(i + 1).trim();

                try {
                    return [key, decodeURIComponent(value)];
                } catch {
                    return [key, value];
                }
            })
            .filter(([key]) => key)
    );
}


const MAX_OCR_REQUEST_BYTES = 2.8 * 1024 * 1024;
const CLOUDFLARE_OCR_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";

function readOcrBody(req) {
    let body = req.body;
    if (typeof body === "string") {
        if (Buffer.byteLength(body, "utf8") > MAX_OCR_REQUEST_BYTES) {
            throw new Error("REQUEST_TOO_LARGE");
        }
        try { body = JSON.parse(body); }
        catch { return null; }
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_OCR_REQUEST_BYTES) {
        throw new Error("REQUEST_TOO_LARGE");
    }
    return body;
}

async function handleCloudflareOcr(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    const origin = req.headers.origin;
    if (origin && req.headers.host) {
        try {
            if (new URL(origin).host.toLowerCase() !== req.headers.host.toLowerCase()) {
                return res.status(403).json({ error: "Origen no autorizado." });
            }
        } catch {
            return res.status(403).json({ error: "Origen no válido." });
        }
    }

    let body;
    try {
        body = readOcrBody(req);
    } catch (error) {
        if (error.message === "REQUEST_TOO_LARGE") {
            return res.status(413).json({ error: "La imagen es demasiado pesada. Reduce su tamaño e inténtalo de nuevo." });
        }
        return res.status(400).json({ error: "No se pudo leer la solicitud." });
    }

    const imageDataUrl = typeof body?.imageDataUrl === "string" ? body.imageDataUrl.trim() : "";
    if (
        !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageDataUrl) ||
        imageDataUrl.length > MAX_OCR_REQUEST_BYTES
    ) {
        return res.status(400).json({ error: "La imagen debe ser JPEG, PNG o WebP y no superar el tamaño permitido." });
    }

    const sessionToken = getCookies(req).lapis_access_token;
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

        const { data: funcionario, error: userError } = await db
            .from("funcionarios")
            .select("activo")
            .eq("user_id", auth.user.id)
            .maybeSingle();

        if (userError) throw userError;
        if (!funcionario || !funcionario.activo) {
            return res.status(403).json({ error: "Usuario no autorizado para utilizar el escáner." });
        }

        const prompt = `Lee esta fotografía de una lápida funeraria y devuelve una ficha estructurada para un sistema de inventario de cementerios.
Prioridades:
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
                `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${CLOUDFLARE_OCR_MODEL}`,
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
        const text = String(modelResult.response || modelResult.description || modelResult.output_text || "").trim();
        if (!text) {
            return res.status(502).json({ error: "Workers AI respondió, pero no devolvió texto reconocible." });
        }

        return res.status(200).json({
            success: true,
            model: CLOUDFLARE_OCR_MODEL,
            text,
            usage: modelResult.usage || result.usage || null
        });

    } catch (error) {
        if (error.name === "AbortError") {
            return res.status(504).json({ error: "Cloudflare tardó más de 45 segundos en analizar la imagen. Inténtalo nuevamente." });
        }
        console.error("[LAPIS][Cloudflare OCR] Server error", {
            message: error.message,
            code: error.code
        });
        return res.status(500).json({ error: "No fue posible completar el análisis en la nube." });
    }
}

module.exports = async function handler(req, res) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    const requestUrl = new URL(req.url || "/", `https://${req.headers.host || "localhost"}`);
    if (req.method === "POST" && requestUrl.searchParams.get("mode") === "ocr") {
        return handleCloudflareOcr(req, res);
    }

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET, POST (mode=ocr)");
        return res.status(405).json({
            error: "Método no permitido."
        });
    }

    const token = getCookies(req).lapis_access_token;
    const photoId = Number(req.query.id);

    if (!token) {
        return res.status(401).json({
            error: "Sesión no encontrada."
        });
    }

    if (!Number.isSafeInteger(photoId) || photoId <= 0) {
        return res.status(400).json({
            error: "Identificador de fotografía no válido."
        });
    }

    try {
        const db = getSupabaseAdmin();

        const { data: auth, error: authError } =
            await db.auth.getUser(token);

        if (authError || !auth?.user) {
            return res.status(401).json({
                error: "Sesión no válida."
            });
        }

        const { data: funcionario, error: userError } = await db
            .from("funcionarios")
            .select("activo")
            .eq("user_id", auth.user.id)
            .maybeSingle();

        if (userError) throw userError;

        if (!funcionario || !funcionario.activo) {
            return res.status(403).json({
                error: "Usuario no autorizado."
            });
        }

        const { data: photo, error: photoError } = await db
            .from("sepultura_fotos")
            .select("id, archivo_r2, tipo_archivo")
            .eq("id", photoId)
            .maybeSingle();

        if (photoError) throw photoError;

        if (!photo || !photo.archivo_r2) {
            return res.status(404).json({
                error: "Fotografía no encontrada."
            });
        }

        const file = await downloadPrivateObject(
            photo.archivo_r2
        );

        res.setHeader(
            "Content-Type",
            photo.tipo_archivo || file.contentType
        );

        res.setHeader(
            "Content-Disposition",
            "inline"
        );

        return res.status(200).send(file.body);

    } catch (error) {
        console.error("[LAPIS VAULT PHOTO]", {
            message: error.message,
            code: error.code
        });

        return res.status(500).json({
            error: "No fue posible recuperar la fotografía."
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
