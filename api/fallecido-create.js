const { getSupabaseAdmin } = require("./_lib/supabase-admin");

function getCookies(req) {
    return Object.fromEntries(
        (req.headers.cookie || "").split(";").map(part => {
            const i = part.indexOf("=");
            if (i < 0) return ["", ""];
            const key = part.slice(0, i).trim();
            const value = part.slice(i + 1).trim();
            try {
                return [key, decodeURIComponent(value)];
            } catch {
                return [key, value];
            }
        }).filter(([key]) => key)
    );
}

function readBody(req) {
    let body = req.body;
    if (typeof body === "string") {
        try { body = JSON.parse(body); } catch { return null; }
    }
    return body && typeof body === "object" && !Array.isArray(body)
        ? body
        : null;
}

function validId(value) {
    const id = String(value ?? "").trim();
    if (!/^\\d{1,19}$/.test(id)) return null;
    try {
        const number = BigInt(id);
        return number > 0n && number <= 9223372036854775807n ? id : null;
    } catch {
        return null;
    }
}

function cleanText(value, max = 2000) {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
}

module.exports = async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return res.status(405).json({ success: false, error: "Método no permitido." });
    }

    const origin = req.headers.origin;
    if (origin && req.headers.host) {
        try {
            if (new URL(origin).host.toLowerCase() !== req.headers.host.toLowerCase()) {
                return res.status(403).json({ success: false, error: "Origen no autorizado." });
            }
        } catch {
            return res.status(403).json({ success: false, error: "Origen no válido." });
        }
    }

    const token = getCookies(req).lapis_access_token;
    if (!token) {
        return res.status(401).json({ success: false, error: "Sesión no encontrada." });
    }

    const body = readBody(req);
    if (!body) {
        return res.status(400).json({ success: false, error: "El cuerpo de la solicitud no contiene JSON válido." });
    }

    const sepulturaId = validId(body.sepultura_id);
    if (!sepulturaId) {
        return res.status(400).json({ success: false, error: "La bóveda seleccionada no es válida." });
    }

    const esNN = body.es_nn === true;
    const nombre = esNN ? "N.N." : cleanText(body.nombre_completo, 250);
    const identificador = esNN
        ? cleanText(body.identificador_complementario, 150) || null
        : null;

    if (!nombre) {
        return res.status(400).json({ success: false, error: "El nombre completo es obligatorio." });
    }

    const fields = ["fecha_nacimiento", "fecha_fallecimiento", "edad_inscrita", "dedicatoria"];
    const values = {};
    for (const field of fields) {
        const value = cleanText(body[field], 2000);
        if (value.length > 2000) {
            return res.status(400).json({ success: false, error: "El campo " + field + " supera el límite permitido." });
        }
        values[field] = value || null;
    }

    try {
        const db = getSupabaseAdmin();
        const { data: auth, error: authError } = await db.auth.getUser(token);
        if (authError || !auth?.user) {
            return res.status(401).json({ success: false, error: "La sesión ha caducado. Ingresa nuevamente." });
        }

        const { data: funcionario, error: userError } = await db
            .from("funcionarios")
            .select("username, rol, activo")
            .eq("user_id", auth.user.id)
            .maybeSingle();

        if (userError) throw userError;
        if (!funcionario || !funcionario.activo ||
            !["administrador", "funcionario"].includes(funcionario.rol)) {
            return res.status(403).json({ success: false, error: "No tienes autorización para registrar fallecidos." });
        }

        const { data: sepultura, error: vaultError } = await db
            .from("sepulturas")
            .select("id, estado")
            .eq("id", sepulturaId)
            .maybeSingle();

        if (vaultError) throw vaultError;
        if (!sepultura) {
            return res.status(404).json({ success: false, error: "No se encontró la bóveda seleccionada." });
        }
        if (String(sepultura.estado || "").toLowerCase() === "libre") {
            return res.status(409).json({
                success: false,
                error: "Esta bóveda está marcada como Libre. Edita primero su estado para poder asociar un fallecido."
            });
        }

        const { data: registro, error: insertError } = await db
            .from("fallecidos")
            .insert({
                sepultura_id: sepulturaId,
                nombre_completo: nombre,
                es_nn: esNN,
                identificador_complementario: identificador,
                ...values
            })
            .select(`
                id,
                sepultura_id,
                nombre_completo,
                es_nn,
                identificador_complementario,
                fecha_nacimiento,
                fecha_fallecimiento,
                edad_inscrita,
                dedicatoria,
                creado_en,
                actualizado_en
            `)
            .single();

        if (insertError) {
            if (insertError.code === "42501") {
                return res.status(403).json({ success: false, error: "Falta permiso INSERT en fallecidos." });
            }
            throw insertError;
        }

        return res.status(201).json({
            success: true,
            message: "Fallecido agregado correctamente a la bóveda.",
            registro
        });
    } catch (error) {
        console.error("[LAPIS FALLECIDO CREATE]", {
            message: error?.message,
            code: error?.code,
            details: error?.details
        });
        return res.status(500).json({
            success: false,
            error: "No fue posible agregar el fallecido. Verifica los datos e inténtalo nuevamente."
        });
    }
};
