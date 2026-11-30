
const crypto = require("crypto");
const { getSupabaseAdmin } = require("./_lib/supabase-admin");
const {
    uploadPrivateObject,
    deletePrivateObject
} = require("./_lib/r2-storage");

const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const MAX_PHOTO_BYTES = 2.7 * 1024 * 1024;

const ESTADOS = [
    "Pendiente",
    "Legible",
    "Parcialmente legible",
    "Ilegible",
    "Ilegible / Deteriorado",
    "Pendiente de revisión",
    "Libre"
];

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

function readBody(req) {
    let body = req.body;

    if (typeof body === "string") {
        if (Buffer.byteLength(body, "utf8") > MAX_REQUEST_BYTES) {
            throw new Error("REQUEST_TOO_LARGE");
        }

        try {
            body = JSON.parse(body);
        } catch {
            return null;
        }
    }

    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        return null;
    }

    const size = Buffer.byteLength(
        JSON.stringify(body),
        "utf8"
    );

    if (size > MAX_REQUEST_BYTES) {
        throw new Error("REQUEST_TOO_LARGE");
    }

    return body;
}

function cleanText(value, max = 2000) {
    if (value === null || value === undefined) return "";
    if (typeof value !== "string") return "";

    return value.trim().slice(0, max);
}

function positiveInteger(value) {
    if (
        typeof value === "string" &&
        !/^\d+$/.test(value.trim())
    ) {
        return null;
    }

    const n = Number(value);

    return Number.isSafeInteger(n) && n > 0
        ? n
        : null;
}

function normalizeEstado(value) {
    const estado = cleanText(value, 60);

    if (!estado) return "Pendiente";

    return ESTADOS.find(
        item => item.toLowerCase() === estado.toLowerCase()
    ) || null;
}

function validateImageSignature(buffer, mime) {
    if (mime === "image/jpeg") {
        return (
            buffer.length >= 3 &&
            buffer[0] === 0xFF &&
            buffer[1] === 0xD8 &&
            buffer[2] === 0xFF
        );
    }

    if (mime === "image/png") {
        return (
            buffer.length >= 8 &&
            buffer.subarray(0, 8).equals(
                Buffer.from([
                    0x89, 0x50, 0x4E, 0x47,
                    0x0D, 0x0A, 0x1A, 0x0A
                ])
            )
        );
    }

    if (mime === "image/webp") {
        return (
            buffer.length >= 12 &&
            buffer.toString("ascii", 0, 4) === "RIFF" &&
            buffer.toString("ascii", 8, 12) === "WEBP"
        );
    }

    return false;
}

function parsePhoto(body) {
    const mime = cleanText(
        body.photoMimeType,
        100
    ).toLowerCase();

    const extensions = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
    };

    if (!extensions[mime]) {
        throw new Error(
            "La fotografía debe ser JPG, PNG o WEBP."
        );
    }

    let base64 = cleanText(
        body.photoBase64,
        MAX_REQUEST_BYTES
    );

    if (base64.startsWith("data:")) {
        const match = base64.match(
            /^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/i
        );

        if (!match || match[1].toLowerCase() !== mime) {
            throw new Error(
                "El formato declarado no coincide con la fotografía."
            );
        }

        base64 = match[2];
    }

    base64 = base64.replace(/\s/g, "");

    if (
        !base64 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) ||
        base64.length % 4 !== 0
    ) {
        throw new Error(
            "Los datos de la fotografía no son válidos."
        );
    }

    const buffer = Buffer.from(base64, "base64");

    if (
        !buffer.length ||
        buffer.length > MAX_PHOTO_BYTES
    ) {
        throw new Error(
            "La fotografía supera el límite permitido de 2.7 MB. Comprímela antes de enviarla."
        );
    }

    if (!validateImageSignature(buffer, mime)) {
        throw new Error(
            "El contenido real del archivo no coincide con el formato declarado."
        );
    }

    return {
        buffer,
        mime,
        extension: extensions[mime],
        name: cleanText(body.photoName, 255) || "lapida"
    };
}

function cleanFileName(name) {
    return name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(0, 100) || "lapida";
}

module.exports = async function handler(req, res) {
    res.setHeader(
        "Cache-Control",
        "no-store, max-age=0"
    );

    res.setHeader(
        "Content-Type",
        "application/json; charset=utf-8"
    );

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");

        return res.status(405).json({
            success: false,
            error: "Método no permitido."
        });
    }

    // 1. VALIDAR ORIGEN
    const origin = req.headers.origin;

    if (origin && req.headers.host) {
        try {
            if (
                new URL(origin).host.toLowerCase() !==
                req.headers.host.toLowerCase()
            ) {
                return res.status(403).json({
                    success: false,
                    error: "Origen no autorizado."
                });
            }
        } catch {
            return res.status(403).json({
                success: false,
                error: "Origen no válido."
            });
        }
    }

    // 2. VALIDAR SESIÓN
    const token = getCookies(req).lapis_access_token;

    if (!token) {
        return res.status(401).json({
            success: false,
            error: "Sesión no encontrada."
        });
    }

    // 3. LEER Y VALIDAR SOLICITUD
    let body;

    try {
        body = readBody(req);
    } catch (error) {
        if (error.message === "REQUEST_TOO_LARGE") {
            return res.status(413).json({
                success: false,
                error: "La solicitud supera el límite de 4 MB. Reduce el tamaño de la fotografía."
            });
        }

        throw error;
    }

    if (!body) {
        return res.status(400).json({
            success: false,
            error: "La solicitud no contiene JSON válido."
        });
    }

    const cementerioId = positiveInteger(
        body.cementerio_id
    );

    const pabellon = positiveInteger(body.pabellon);
    const galeria = positiveInteger(body.galeria);
    const fila = positiveInteger(body.fila);

    if (!cementerioId || !pabellon || !galeria || !fila) {
        return res.status(400).json({
            success: false,
            error: "Selecciona un cementerio y completa pabellón, galería y fila con números enteros mayores que cero."
        });
    }

    const estado = normalizeEstado(body.estado);

    if (!estado) {
        return res.status(400).json({
            success: false,
            error: "El estado de la bóveda no es válido."
        });
    }

    // 4. VALIDAR FALLECIDOS
    if (
        body.fallecidos !== undefined &&
        !Array.isArray(body.fallecidos)
    ) {
        return res.status(400).json({
            success: false,
            error: "El listado de fallecidos debe ser un arreglo."
        });
    }

    const personas = body.fallecidos || [];

    if (personas.length > 30) {
        return res.status(400).json({
            success: false,
            error: "Una bóveda admite como máximo 30 fallecidos."
        });
    }

    const fallecidos = [];

    for (const persona of personas) {
        if (
            !persona ||
            typeof persona !== "object" ||
            Array.isArray(persona)
        ) {
            return res.status(400).json({
                success: false,
                error: "Existe un registro de fallecido no válido."
            });
        }

        const nombre = cleanText(
            persona.nombre_completo,
            250
        );

        // El escáner puede generar un marcador de bóveda libre.
        if (/^LIBRE(?:\s*\(.*\))?$/i.test(nombre)) {
            continue;
        }

        if (!nombre) {
            return res.status(400).json({
                success: false,
                error: "Todos los fallecidos deben tener nombre completo."
            });
        }

        fallecidos.push({
            nombre_completo: nombre,
            fecha_nacimiento:
                cleanText(persona.fecha_nacimiento, 100) || null,
            fecha_fallecimiento:
                cleanText(persona.fecha_fallecimiento, 100) || null,
            edad_inscrita:
                cleanText(persona.edad_inscrita, 100) || null,
            dedicatoria:
                cleanText(persona.dedicatoria, 2000) || null
        });
    }

    if (estado === "Libre" && fallecidos.length > 0) {
        return res.status(400).json({
            success: false,
            error: "Una bóveda marcada como Libre no puede contener fallecidos."
        });
    }

    if (estado !== "Libre" && fallecidos.length === 0) {
        return res.status(400).json({
            success: false,
            error: "Debes registrar al menos un fallecido en una bóveda ocupada."
        });
    }

    // 5. VALIDAR FOTOGRAFÍA
    let photo;

    try {
        photo = parsePhoto(body);
    } catch (error) {
        return res.status(400).json({
            success: false,
            error: error.message
        });
    }

    // 6. PREPARAR DATOS DE LA BÓVEDA
    const codigoInventario =
        cleanText(body.codigo_inventario, 120) || null;

    const codigoOriginal =
        cleanText(body.codigo_original, 120) || null;

    const observaciones =
        cleanText(body.observaciones, 5000) || null;

   let db;
let sepulturaId = null;
let archivoR2 = null;

let createdSepultura = false;
let reutilizada = false;
let insertedFallecidoIds = [];
let insertedPhotoId = null;

    try {
        db = getSupabaseAdmin();

        // 7. VALIDAR USUARIO EN SUPABASE AUTH
        const { data: auth, error: authError } =
            await db.auth.getUser(token);

        if (authError || !auth?.user) {
            return res.status(401).json({
                success: false,
                error: "La sesión ha caducado. Ingresa nuevamente."
            });
        }

        // 8. VALIDAR FUNCIONARIO
        const { data: funcionario, error: userError } = await db
            .from("funcionarios")
            .select("username, rol, activo")
            .eq("user_id", auth.user.id)
            .maybeSingle();

        if (userError) throw userError;

        if (
            !funcionario ||
            !funcionario.activo ||
            !["administrador", "funcionario"].includes(
                funcionario.rol
            )
        ) {
            return res.status(403).json({
                success: false,
                error: "Usuario sin autorización para registrar."
            });
        }

        // 9. VALIDAR CEMENTERIO
        const { data: cementerio, error: cemeteryError } =
            await db
                .from("cementerios")
                .select("id, estado")
                .eq("id", cementerioId)
                .maybeSingle();

        if (cemeteryError) throw cemeteryError;

        if (!cementerio || !cementerio.estado) {
            return res.status(400).json({
                success: false,
                error: "El cementerio seleccionado no existe o está inactivo."
            });
        }

       
        // 10. BUSCAR O CREAR BOVEDA POR UBICACION

        const selectSepultura = `
            id,
            serial,
            cementerio_id,
            codigo_original,
            codigo_inventario,
            pabellon,
            galeria,
            fila,
            estado,
            observaciones,
            creado_en,
            actualizado_en
        `;

        let { data: sepultura, error: searchError } = await db
            .from("sepulturas")
            .select(selectSepultura)
            .eq("cementerio_id", cementerioId)
            .eq("pabellon", pabellon)
            .eq("galeria", galeria)
            .eq("fila", fila)
            .maybeSingle();

        if (searchError) throw searchError;

        if (sepultura) {
            // REUTILIZAR LA BOVEDA EXISTENTE.
            // No sobrescribir sus datos ni su serial.
            reutilizada = true;
            sepulturaId = sepultura.id;

            console.log(
                "[LAPIS] Reutilizando bóveda:",
                sepultura.serial
            );

        } else {
            // CREAR NUEVA BOVEDA.
            // El serial lo genera PostgreSQL automáticamente.

            const { data: nuevaSepultura, error: insertError } =
                await db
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
                    .select(selectSepultura)
                    .single();

            if (insertError) {
                // Otra solicitud pudo crear la misma ubicación
                // mientras esta solicitud estaba ejecutándose.

                if (insertError.code === "23505") {
                    const { data: existente, error: retryError } =
                        await db
                            .from("sepulturas")
                            .select(selectSepultura)
                            .eq("cementerio_id", cementerioId)
                            .eq("pabellon", pabellon)
                            .eq("galeria", galeria)
                            .eq("fila", fila)
                            .maybeSingle();

                    if (retryError) throw retryError;

                    if (!existente) {
                        return res.status(409).json({
                            success: false,
                            error: "El código original o de inventario ya pertenece a otra bóveda."
                        });
                    }

                    sepultura = existente;
                    reutilizada = true;
                    sepulturaId = existente.id;

                } else {
                    throw insertError;
                }

            } else {
                sepultura = nuevaSepultura;
                sepulturaId = nuevaSepultura.id;
                createdSepultura = true;
            }
        }

        // 11. REGISTRAR SOLAMENTE FALLECIDOS NUEVOS

        const { data: personasExistentes, error: existingPeopleError } =
            await db
                .from("fallecidos")
                .select("id, nombre_completo")
                .eq("sepultura_id", sepulturaId);

        if (existingPeopleError) throw existingPeopleError;

        const nombresExistentes = new Set(
            (personasExistentes || []).map(persona =>
                persona.nombre_completo
                    .trim()
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .toLowerCase()
            )
        );

        const personasNuevas = fallecidos.filter(persona => {
            const nombreNormalizado = persona.nombre_completo
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .trim()
                .toLowerCase();

            return !nombresExistentes.has(nombreNormalizado);
        });

        let peopleSaved = [];

        if (personasNuevas.length > 0) {
            const peopleRows = personasNuevas.map(persona => ({
                sepultura_id: sepulturaId,
                ...persona
            }));

            const { data, error } = await db
                .from("fallecidos")
                .insert(peopleRows)
                .select(`
                    id,
                    sepultura_id,
                    nombre_completo,
                    fecha_nacimiento,
                    fecha_fallecimiento,
                    edad_inscrita,
                    dedicatoria,
                    creado_en,
                    actualizado_en
                `);

            if (error) throw error;

            peopleSaved = data || [];

            insertedFallecidoIds = peopleSaved.map(persona => persona.id);
        }


        // 11. REGISTRAR FALLECIDOS
        let peopleSaved = [];

        if (fallecidos.length > 0) {
            const peopleRows = fallecidos.map(persona => ({
                sepultura_id: sepulturaId,
                ...persona
            }));

            const { data, error } = await db
                .from("fallecidos")
                .insert(peopleRows)
                .select(`
                    id,
                    sepultura_id,
                    nombre_completo,
                    fecha_nacimiento,
                    fecha_fallecimiento,
                    edad_inscrita,
                    dedicatoria,
                    creado_en,
                    actualizado_en
                `);

            if (error) throw error;

            peopleSaved = data || [];
        }

        // 12. SUBIR FOTOGRAFÍA A CLOUDFLARE R2
        const safeName = cleanFileName(photo.name);

        archivoR2 =
            `sepulturas/${sepulturaId}/${crypto.randomUUID()}-${safeName}.${photo.extension}`;

        await uploadPrivateObject({
            key: archivoR2,
            body: photo.buffer,
            contentType: photo.mime
        });

        // 13. REGISTRAR FOTOGRAFÍA EN SUPABASE
        const { data: photoSaved, error: photoError } =
            await db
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
                    tamano_bytes,
                    creado_en
                `)
                .single();

        if (photoError) throw photoError;

        // 14. CONFIRMAR REGISTRO
        return res.status(201).json({
            success: true,
            message: "Bóveda, fallecidos y fotografía guardados correctamente.",
            sepultura,
            fallecidos: peopleSaved,
            fotografia: photoSaved
        });

    } catch (error) {
        console.error("[LAPIS RECORD CREATE]", {
            message: error?.message,
            code: error?.code,
            details: error?.details,
            hint: error?.hint
        });

        // 15. REVERSIÓN EXPLÍCITA DE LA BASE DE DATOS
        let rollbackOk = true;

        if (sepulturaId && db) {
            const cleanupTables = [
                "sepultura_fotos",
                "fallecidos"
            ];

            for (const table of cleanupTables) {
                try {
                    const { error: cleanupError } = await db
                        .from(table)
                        .delete()
                        .eq("sepultura_id", sepulturaId);

                    if (cleanupError) {
                        rollbackOk = false;

                        console.error(
                            `[LAPIS ROLLBACK ${table}]`,
                            cleanupError.message
                        );
                    }
                } catch (cleanupError) {
                    rollbackOk = false;

                    console.error(
                        `[LAPIS ROLLBACK ${table}]`,
                        cleanupError.message
                    );
                }
            }

            if (rollbackOk) {
                try {
                    const { error: rollbackError } = await db
                        .from("sepulturas")
                        .delete()
                        .eq("id", sepulturaId);

                    if (rollbackError) {
                        rollbackOk = false;

                        console.error(
                            "[LAPIS ROLLBACK SEPULTURA]",
                            rollbackError.message
                        );
                    }
                } catch (rollbackError) {
                    rollbackOk = false;

                    console.error(
                        "[LAPIS ROLLBACK SEPULTURA]",
                        rollbackError.message
                    );
                }
            }
        }

        // 16. ELIMINAR OBJETO R2 SOLO SI LA REVERSIÓN DB FUE SEGURA
        if (archivoR2 && rollbackOk) {
            try {
                await deletePrivateObject(archivoR2);
            } catch (cleanupError) {
                console.error(
                    "[LAPIS R2 CLEANUP]",
                    cleanupError.message
                );
            }
        }

        return res.status(500).json({
            success: false,
            error: "No fue posible completar el registro. Verifica los datos e inténtalo nuevamente.",
            detail: process.env.NODE_ENV === "development"
                ? error.message
                : undefined
        });
    }
};
