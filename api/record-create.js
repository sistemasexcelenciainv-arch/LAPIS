
const crypto = require("crypto");
const { getSupabaseAdmin } = require("./_lib/supabase-admin");
const {
    uploadPrivateObject,
    deletePrivateObject
} = require("./_lib/r2-storage");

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

function cleanText(value, max = 2000) {
    if (value === null || value === undefined) return "";
    if (typeof value !== "string") return "";
    return value.trim().slice(0, max);
}

function positiveInteger(value) {
    const n = Number(value);

    return Number.isSafeInteger(n) && n > 0
        ? n
        : null;
}

function parsePhoto(body) {
    const mime = cleanText(body.photoMimeType, 100).toLowerCase();

    const allowed = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowed.includes(mime)) {
        throw new Error("La fotografía debe ser JPG, PNG o WEBP.");
    }

    let base64 = cleanText(body.photoBase64, 12000000);

    if (base64.startsWith("data:")) {
        const match = base64.match(
            /^data:image\/(?:jpeg|png|webp);base64,(.+)$/i
        );

        if (!match) {
            throw new Error("Formato de fotografía no válido.");
        }

        base64 = match[1];
    }

    base64 = base64.replace(/\s/g, "");

    if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
        throw new Error("La fotografía no contiene datos válidos.");
    }

    const buffer = Buffer.from(base64, "base64");

    if (!buffer.length || buffer.length > 8 * 1024 * 1024) {
        throw new Error("La fotografía supera el límite de 8 MB.");
    }

    return {
        buffer,
        mime,
        name: cleanText(body.photoName, 255) || "lapida"
    };
}

module.exports = async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader(
        "Content-Type",
        "application/json; charset=utf-8"
    );

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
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
            error: "La solicitud no contiene JSON válido."
        });
    }

    const cementerioId = positiveInteger(body.cementerio_id);
    const pabellon = positiveInteger(body.pabellon);
    const galeria = positiveInteger(body.galeria);
    const fila = positiveInteger(body.fila);

    const personas = body.fallecidos;

    if (!cementerioId || !pabellon || !galeria || !fila) {
        return res.status(400).json({
            error: "Selecciona un cementerio y completa pabellón, galería y fila."
        });
    }

    if (
        !Array.isArray(personas) ||
        personas.length < 1 ||
        personas.length > 30
    ) {
        return res.status(400).json({
            error: "Debes registrar entre 1 y 30 fallecidos por bóveda."
        });
    }

    const fallecidos = [];

    for (const persona of personas) {
        const nombre = cleanText(persona.nombre_completo, 250);

        if (!nombre) {
            return res.status(400).json({
                error: "Todos los fallecidos deben tener nombre completo."
            });
        }

        fallecidos.push({
            nombre_completo: nombre,
            fecha_nacimiento: cleanText(persona.fecha_nacimiento, 100) || null,
            fecha_fallecimiento: cleanText(persona.fecha_fallecimiento, 100) || null,
            edad_inscrita: cleanText(persona.edad_inscrita, 100) || null,
            dedicatoria: cleanText(persona.dedicatoria, 2000) || null
        });
    }

    let photo;

    try {
        photo = parsePhoto(body);
    } catch (error) {
        return res.status(400).json({
            error: error.message
        });
    }

    const codigoInventario =
        cleanText(body.codigo_inventario, 120) || null;

    const codigoOriginal =
        cleanText(body.codigo_original, 120) || null;

    const observaciones =
        cleanText(body.observaciones, 5000) || null;

    const estados = [
        "Pendiente",
        "Legible",
        "Ilegible",
        "Libre"
    ];

    const estado = estados.includes(body.estado)
        ? body.estado
        : "Pendiente";

    let sepulturaId = null;
    let archivoR2 = null;
    let db;

    try {
        db = getSupabaseAdmin();

        // 1. VALIDAR SESIÓN
        const { data: auth, error: authError } =
            await db.auth.getUser(token);

        if (authError || !auth?.user) {
            return res.status(401).json({
                error: "La sesión ha caducado. Ingresa nuevamente."
            });
        }

        // 2. VALIDAR FUNCIONARIO
        const { data: funcionario, error: userError } = await db
            .from("funcionarios")
            .select("username, rol, activo")
            .eq("user_id", auth.user.id)
            .maybeSingle();

        if (userError) throw userError;

        if (
            !funcionario ||
            !funcionario.activo ||
            !["administrador", "funcionario"].includes(funcionario.rol)
        ) {
            return res.status(403).json({
                error: "Usuario sin autorización para registrar."
            });
        }

        // 3. VALIDAR CEMENTERIO
        const { data: cementerio, error: cemeteryError } = await db
            .from("cementerios")
            .select("id, estado")
            .eq("id", cementerioId)
            .maybeSingle();

        if (cemeteryError) throw cemeteryError;

        if (!cementerio || !cementerio.estado) {
            return res.status(400).json({
                error: "El cementerio seleccionado no existe o está inactivo."
            });
        }

        // 4. CREAR BÓVEDA
        // El serial lo genera exclusivamente el trigger de PostgreSQL.
        const { data: sepultura, error: sepulturaError } = await db
            .from("sepulturas")
            .insert({
                cementerio_id: cementerioId,
                codigo_original: codigoOriginal,
                codigo_inventario: codigoInventario,
                pabellon,
                galeria,
                fila,
                estado,
                observaciones
            })
            .select(`
                id,
                serial,
                cementerio_id,
                codigo_original,
                codigo_inventario,
                pabellon,
                galeria,
                fila,
                estado
            `)
            .single();

        if (sepulturaError) {
            if (sepulturaError.code === "23505") {
                return res.status(409).json({
                    error: "El código de inventario u original ya está asignado a otra bóveda."
                });
            }

            throw sepulturaError;
        }

        sepulturaId = sepultura.id;

        // 5. REGISTRAR TODOS LOS FALLECIDOS
        const peopleRows = fallecidos.map(persona => ({
            sepultura_id: sepulturaId,
            ...persona
        }));

        const { data: peopleSaved, error: peopleError } = await db
            .from("fallecidos")
            .insert(peopleRows)
            .select(`
                id,
                sepultura_id,
                nombre_completo,
                fecha_nacimiento,
                fecha_fallecimiento,
                edad_inscrita,
                dedicatoria
            `);

        if (peopleError) throw peopleError;

        // 6. SUBIR FOTOGRAFÍA PRIVADA A R2
        const extension = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
        }[photo.mime];

        const safeName = photo.name
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9._-]/g, "_")
            .slice(0, 100);

        archivoR2 =
            `sepulturas/${sepulturaId}/${crypto.randomUUID()}-${safeName}.${extension}`;

        await uploadPrivateObject({
            key: archivoR2,
            body: photo.buffer,
            contentType: photo.mime
        });

        // 7. REGISTRAR REFERENCIA DE LA FOTOGRAFÍA
        const { data: photoSaved, error: photoError } = await db
            .from("sepultura_fotos")
            .insert({
                sepultura_id: sepulturaId,
                tipo_fotografia: "lapida",
                archivo_r2: archivoR2,
                nombre_original: photo.name,
                tipo_archivo: photo.mime,
                tamano_bytes: photo.buffer.length
            })
            .select(`
                id,
                sepultura_id,
                tipo_fotografia,
                archivo_r2,
                nombre_original,
                tipo_archivo,
                tamano_bytes
            `)
            .single();

        if (photoError) throw photoError;

        // 8. CONFIRMAR REGISTRO
        return res.status(201).json({
            success: true,
            message: "Bóveda, fallecidos y fotografía guardados correctamente.",
            sepultura,
            fallecidos: peopleSaved || [],
            fotografia: photoSaved
        });

    } catch (error) {
        console.error("[LAPIS RECORD CREATE]", {
            message: error?.message,
            code: error?.code,
            details: error?.details,
            hint: error?.hint
        });

        // 9. COMPENSACIÓN SI FALLA ALGUNA OPERACIÓN
        if (archivoR2) {
            try {
                await deletePrivateObject(archivoR2);
            } catch (cleanupError) {
                console.error("[LAPIS R2 CLEANUP]", cleanupError.message);
            }
        }

        if (sepulturaId && db) {
            try {
                // La eliminación de la bóveda activa ON DELETE CASCADE
                // para fallecidos y fotografías.
                const { error: rollbackError } = await db
                    .from("sepulturas")
                    .delete()
                    .eq("id", sepulturaId);

                if (rollbackError) {
                    console.error(
                        "[LAPIS DATABASE ROLLBACK]",
                        rollbackError.message
                    );
                }
            } catch (rollbackError) {
                console.error(
                    "[LAPIS DATABASE ROLLBACK]",
                    rollbackError.message
                );
            }
        }

        return res.status(500).json({
            error: "No fue posible completar el registro. Verifica los datos e inténtalo nuevamente.",
            detail: process.env.NODE_ENV === "development"
                ? error.message
                : undefined
        });
    }
};
