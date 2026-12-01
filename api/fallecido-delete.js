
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
        try {
            body = JSON.parse(body);
        } catch {
            return null;
        }
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return null;
    }

    return body;
}

module.exports = async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method !== "DELETE") {
        res.setHeader("Allow", "DELETE");

        return res.status(405).json({
            error: "Método no permitido."
        });
    }

    const origin = req.headers.origin;

    if (origin && req.headers.host) {
        try {
            if (new URL(origin).host !== req.headers.host) {
                return res.status(403).json({
                    error: "Origen no autorizado."
                });
            }
        } catch {
            return res.status(403).json({
                error: "Origen no válido."
            });
        }
    }

    const token = getCookies(req).lapis_access_token;

    if (!token) {
        return res.status(401).json({
            error: "Sesión no encontrada."
        });
    }

    const body = readBody(req);

    if (!body) {
        return res.status(400).json({
            error: "Solicitud no válida."
        });
    }

    const id = String(body.id ?? "").trim();

    if (!/^\d{1,19}$/.test(id) || BigInt(id) <= 0n ||
        BigInt(id) > 9223372036854775807n) {
        return res.status(400).json({
            error: "Identificador de fallecido no válido."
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
            .select("username, rol, activo")
            .eq("user_id", auth.user.id)
            .maybeSingle();

        if (userError) throw userError;

        if (!funcionario || !funcionario.activo) {
            return res.status(403).json({
                error: "Usuario no autorizado."
            });
        }

        if (funcionario.rol !== "administrador") {
            return res.status(403).json({
                error: "Solo los administradores pueden eliminar fallecidos."
            });
        }

        const { data, error } = await db
            .from("fallecidos")
            .delete()
            .eq("id", id)
            .select("id, sepultura_id")
            .maybeSingle();

        if (error) {
            console.error("[LAPIS DELETE FALLECIDO]", error);

            if (error.code === "23503") {
                return res.status(409).json({
                    error: "No se puede eliminar porque existen registros relacionados."
                });
            }

            throw error;
        }

        if (!data) {
            return res.status(404).json({
                error: "No se encontró el fallecido."
            });
        }

        console.info("[LAPIS DELETE FALLECIDO]", {
            eliminado: data.id,
            administrador: funcionario.username
        });

        return res.status(200).json({
            success: true,
            message: "Registro del fallecido eliminado correctamente.",
            eliminado: data.id,
            sepultura_id: data.sepultura_id
        });

    } catch (error) {
        console.error("[LAPIS DELETE FALLECIDO]", {
            message: error.message,
            code: error.code
        });

        return res.status(500).json({
            error: "No fue posible eliminar el registro."
        });
    }
};
