const { getSupabaseAdmin } = require("./_lib/supabase-admin");

function parseCookies(req) {
    return Object.fromEntries((req.headers.cookie || "").split(";").map(part => {
        const i = part.indexOf("=");
        if (i < 0) return ["", ""];
        const key = part.slice(0, i).trim();
        const value = part.slice(i + 1).trim();
        try { return [key, decodeURIComponent(value)]; }
        catch { return [key, value]; }
    }).filter(([key]) => key));
}

async function fetchAll(makeQuery) {
    const rows = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
        const { data, error } = await makeQuery().range(from, from + pageSize - 1);
        if (error) throw error;
        const page = data || [];
        rows.push(...page);
        if (page.length < pageSize) break;
    }
    return rows;
}

function toTime(value) {
    const time = value ? Date.parse(value) : NaN;
    return Number.isFinite(time) ? time : null;
}

function isEdited(created, updated) {
    const a = toTime(created);
    const b = toTime(updated);
    return a !== null && b !== null && b > a + 1000;
}

module.exports = async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "Método no permitido." });
    }

    const token = parseCookies(req).lapis_access_token;
    if (!token) {
        return res.status(401).json({ authenticated: false, error: "Sesión no encontrada." });
    }

    try {
        const db = getSupabaseAdmin();
        const { data: auth, error: authError } = await db.auth.getUser(token);
        if (authError || !auth?.user) {
            return res.status(401).json({ authenticated: false, error: "Sesión no válida." });
        }

        const { data: funcionario, error: userError } = await db
            .from("funcionarios")
            .select("username, rol, activo")
            .eq("user_id", auth.user.id)
            .maybeSingle();

        if (userError) throw userError;
        if (!funcionario || !funcionario.activo ||
            !["administrador", "funcionario"].includes(funcionario.rol)) {
            return res.status(403).json({ error: "Usuario no autorizado." });
        }

        const { data: cementerios, error: cemeteryError } = await db
            .from("cementerios")
            .select("id, nombre, estado")
            .order("nombre");
        if (cemeteryError) throw cemeteryError;

        const [sepulturas, fallecidos] = await Promise.all([
            fetchAll(() => db.from("sepulturas")
                .select("id, serial, cementerio_id, estado, creado_en, actualizado_en")
                .order("id")),
            fetchAll(() => db.from("fallecidos")
                .select("id, sepultura_id, nombre_completo, es_nn, creado_en, actualizado_en")
                .order("id"))
        ]);

        const vaultById = new Map(sepulturas.map(item => [String(item.id), item]));
        const cemeteries = (cementerios || []).map(cem => {
            const vaults = sepulturas.filter(item => String(item.cementerio_id) === String(cem.id));
            const vaultIds = new Set(vaults.map(item => String(item.id)));
            const people = fallecidos.filter(item => vaultIds.has(String(item.sepultura_id)));
            const nn = people.filter(item => item.es_nn === true).length;
            return {
                id: cem.id,
                nombre: cem.nombre,
                activo: cem.estado === true,
                total_bovedas: vaults.length,
                bovedas_libres: vaults.filter(item => item.estado === "Libre").length,
                bovedas_no_libres: vaults.filter(item => item.estado !== "Libre").length,
                total_personas: people.length,
                personas_nn: nn,
                personas_identificadas: people.length - nn
            };
        });

        const events = [];
        const addEvent = (record, kind, label, cemeteryId, created, updated, detail) => {
            const edited = isEdited(created, updated);
            const date = edited ? updated : created;
            const time = toTime(date);
            if (time === null) return;
            events.push({
                id: String(record.id) + "-" + kind + (edited ? "-edit" : "-create"),
                cementerio_id: cemeteryId,
                tipo: edited ? "Edición" : "Creación",
                entidad: label,
                detalle: detail,
                fecha: date,
                timestamp: time
            });
        };

        for (const vault of sepulturas) {
            addEvent(
                vault, "boveda", "Bóveda", vault.cementerio_id,
                vault.creado_en, vault.actualizado_en,
                "Bóveda " + (vault.serial || ("#" + vault.id))
            );
        }

        for (const person of fallecidos) {
            const vault = vaultById.get(String(person.sepultura_id));
            if (!vault) continue;
            const name = person.es_nn === true ? "N.N." : (person.nombre_completo || "Persona sin nombre");
            addEvent(
                person, "persona", person.es_nn === true ? "Persona N.N." : "Persona identificada",
                vault.cementerio_id, person.creado_en, person.actualizado_en, name
            );
        }

        events.sort((a, b) => b.timestamp - a.timestamp);
        const latestMovements = events.slice(0, 60).map(({ timestamp, ...event }) => event);

        const now = new Date();
        const makeMonths = () => {
            const months = [];
            for (let offset = 11; offset >= 0; offset--) {
                const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
                months.push({
                    key: date.toISOString().slice(0, 7),
                    etiqueta: new Intl.DateTimeFormat("es-CO", { month: "short", year: "2-digit", timeZone: "UTC" }).format(date),
                    nn: 0,
                    identificadas: 0,
                    bovedas: 0
                });
            }
            return months;
        };
        const growthByCemetery = {};
        for (const cem of cementerios || []) growthByCemetery[String(cem.id)] = makeMonths();
        const monthMaps = new Map(Object.entries(growthByCemetery).map(([id, rows]) =>
            [id, new Map(rows.map(item => [item.key, item]))]
        ));
        const globalMonths = makeMonths();
        const globalMonthMap = new Map(globalMonths.map(item => [item.key, item]));

        for (const person of fallecidos) {
            const vault = vaultById.get(String(person.sepultura_id));
            if (!vault || !person.creado_en) continue;
            const key = String(person.creado_en).slice(0, 7);
            const id = String(vault.cementerio_id);
            const bucket = monthMaps.get(id)?.get(key);
            const globalBucket = globalMonthMap.get(key);
            for (const target of [bucket, globalBucket]) {
                if (!target) continue;
                if (person.es_nn === true) target.nn++;
                else target.identificadas++;
            }
        }
        for (const vault of sepulturas) {
            if (!vault.creado_en) continue;
            const key = String(vault.creado_en).slice(0, 7);
            const id = String(vault.cementerio_id);
            const bucket = monthMaps.get(id)?.get(key);
            const globalBucket = globalMonthMap.get(key);
            if (bucket) bucket.bovedas++;
            if (globalBucket) globalBucket.bovedas++;
        }

        return res.status(200).json({
            authenticated: true,
            funcionario: { username: funcionario.username, rol: funcionario.rol },
            generado_en: new Date().toISOString(),
            resumen: {
                cementerios: cemeteries.length,
                bovedas: sepulturas.length,
                personas: fallecidos.length,
                nn: fallecidos.filter(item => item.es_nn === true).length,
                identificadas: fallecidos.filter(item => item.es_nn !== true).length,
                movimientos_disponibles: events.length
            },
            cementerios: cemeteries,
            crecimiento: globalMonths,
            crecimiento_por_cementerio: growthByCemetery,
            movimientos: latestMovements
        });
    } catch (error) {
        console.error("[LAPIS REPORTS]", {
            message: error?.message,
            code: error?.code,
            details: error?.details
        });
        return res.status(500).json({
            error: "No fue posible generar los estudios. Verifica los registros y la conexión con la base de datos."
        });
    }
};
