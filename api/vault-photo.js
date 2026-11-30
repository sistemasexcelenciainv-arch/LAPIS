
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

module.exports = async function handler(req, res) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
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
