
const { getSupabaseAdmin } = require("./_lib/supabase-admin");

function cookies(req) {
    return Object.fromEntries(
        (req.headers.cookie || "").split(";").map(part => {
            const i = part.indexOf("=");
            if (i < 0) return ["", ""];
            const k = part.slice(0, i).trim();
            const v = part.slice(i + 1).trim();
            try { return [k, decodeURIComponent(v)]; }
            catch { return [k, v]; }
        }).filter(([k]) => k)
    );
}

// Supabase/PostgREST puede limitar cada respuesta. Leer por páginas evita
// que inventarios grandes queden truncados silenciosamente en la interfaz.
async function fetchAllPages(buildQuery, pageSize = 1000) {
    const rows = [];

    for (let from = 0; ; from += pageSize) {
        const { data, error } = await buildQuery()
            .range(from, from + pageSize - 1);

        if (error) throw error;

        const page = data || [];
        rows.push(...page);

        if (page.length < pageSize) break;
    }

    return rows;
}

// Divide los IDs para evitar consultas .in(...) excesivamente grandes.
async function fetchByVaultIds(buildQuery, ids, chunkSize = 400) {
    const rows = [];

    for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize);
        const chunkRows = await fetchAllPages(() => buildQuery(chunk));
        rows.push(...chunkRows);
    }

    return rows;
}

module.exports = async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "Método no permitido." });
    }

    const token = cookies(req).lapis_access_token;

    if (!token) {
        return res.status(401).json({
            error: "Sesión no encontrada."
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

        // Selector liviano de cementerios para los módulos Registros y Consulta.
        if (String(req.query.mode || "") === "cemeteries") {
            const { data, error } = await db.from("cementerios")
                .select("id, nombre, estado")
                .eq("estado", true)
                .order("nombre");
            if (error) throw error;
            return res.status(200).json({ authenticated: true, cementerios: data || [] });
        }

        // Datos de estudios e informes, integrados en esta función existente
        // para no añadir una nueva Serverless Function al proyecto.
        if (String(req.query.mode || "") === "reports") {
            const [cemResult, vaultRows, peopleRows] = await Promise.all([
                db.from("cementerios").select("id, nombre, estado").order("nombre"),
                fetchAllPages(() => db.from("sepulturas")
                    .select("id, serial, cementerio_id, numero_oficial, estado, creado_en, actualizado_en")
                    .order("id")),
                fetchAllPages(() => db.from("fallecidos")
                    .select("id, sepultura_id, nombre_completo, es_nn, creado_en, actualizado_en")
                    .order("id"))
            ]);
            if (cemResult.error) throw cemResult.error;
            const cemRows = cemResult.data || [];
            const vaultById = new Map(vaultRows.map(v => [String(v.id), v]));
            const cemeteryStats = cemRows.map(cem => {
                const vaults = vaultRows.filter(v => String(v.cementerio_id) === String(cem.id));
                const ids = new Set(vaults.map(v => String(v.id)));
                const people = peopleRows.filter(p => ids.has(String(p.sepultura_id)));
                const nn = people.filter(p => p.es_nn === true).length;
                return { id:cem.id,nombre:cem.nombre,activo:cem.estado===true,total_bovedas:vaults.length,
                    bovedas_libres:vaults.filter(v=>v.estado==="Libre").length,
                    bovedas_no_libres:vaults.filter(v=>v.estado!=="Libre").length,
                    total_personas:people.length,personas_nn:nn,personas_identificadas:people.length-nn };
            });
            const toTime = value => { const t=value?Date.parse(value):NaN; return Number.isFinite(t)?t:null; };
            const events=[];
            const addEvent=(record,kind,label,cemeteryId,created,updated,detail)=>{
                const a=toTime(created),b=toTime(updated),edited=a!==null&&b!==null&&b>a+1000;
                const date=edited?updated:created,timestamp=toTime(date);if(timestamp===null)return;
                events.push({id:String(record.id)+"-"+kind+(edited?"-edit":"-create"),cementerio_id:cemeteryId,
                    tipo:edited?"Edición":"Creación",entidad:label,detalle:detail,fecha:date,timestamp});
            };
            for(const v of vaultRows)addEvent(v,"boveda","Bóveda",v.cementerio_id,v.creado_en,v.actualizado_en,"Bóveda "+(v.serial||("#"+v.id)));
            for(const p of peopleRows){const v=vaultById.get(String(p.sepultura_id));if(!v)continue;
                addEvent(p,"persona",p.es_nn===true?"Persona N.N.":"Persona identificada",v.cementerio_id,p.creado_en,p.actualizado_en,
                    p.es_nn===true?"N.N.":(p.nombre_completo||"Persona sin nombre"));}
            events.sort((a,b)=>b.timestamp-a.timestamp);
            const latestMovements=events.slice(0,60).map(({timestamp,...event})=>event);
            const makeMonths=()=>{const months=[],now=new Date();for(let offset=11;offset>=0;offset--){
                const date=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-offset,1));
                months.push({key:date.toISOString().slice(0,7),etiqueta:new Intl.DateTimeFormat("es-CO",{month:"short",year:"2-digit",timeZone:"UTC"}).format(date),nn:0,identificadas:0,bovedas:0});}
                return months;};
            const growthByCemetery={};for(const cem of cemRows)growthByCemetery[String(cem.id)]=makeMonths();
            const monthMaps=new Map(Object.entries(growthByCemetery).map(([id,rows])=>[id,new Map(rows.map(item=>[item.key,item]))]));
            const globalMonths=makeMonths(),globalMap=new Map(globalMonths.map(item=>[item.key,item]));
            for(const p of peopleRows){const v=vaultById.get(String(p.sepultura_id));if(!v||!p.creado_en)continue;
                const key=String(p.creado_en).slice(0,7),id=String(v.cementerio_id);
                for(const target of [monthMaps.get(id)?.get(key),globalMap.get(key)]){if(!target)continue;if(p.es_nn===true)target.nn++;else target.identificadas++;}}
            for(const v of vaultRows){if(!v.creado_en)continue;const key=String(v.creado_en).slice(0,7),id=String(v.cementerio_id);
                for(const target of [monthMaps.get(id)?.get(key),globalMap.get(key)])if(target)target.bovedas++;}
            return res.status(200).json({authenticated:true,funcionario:{username:funcionario.username,rol:funcionario.rol},
                generado_en:new Date().toISOString(),resumen:{cementerios:cemRows.length,bovedas:vaultRows.length,personas:peopleRows.length,
                    nn:peopleRows.filter(p=>p.es_nn===true).length,identificadas:peopleRows.filter(p=>p.es_nn!==true).length,movimientos_disponibles:events.length},
                cementerios:cemeteryStats,crecimiento:globalMonths,crecimiento_por_cementerio:growthByCemetery,movimientos:latestMovements});
        }

        // Modo especializado para descarga masiva. Reutiliza esta función
        // para respetar el límite de funciones Serverless del plan Hobby.
        if (String(req.query.mode || "") === "bulk-pdf-data") {
            const positiveInt = value => {
                if (value === undefined || value === null || value === "") return null;
                const n = Number(value);
                return Number.isSafeInteger(n) && n > 0 ? n : null;
            };
            const cemeteryId = positiveInt(req.query.cementerio_id);
            const pavilion = positiveInt(req.query.pabellon);
            const gallery = positiveInt(req.query.galeria);
            const row = positiveInt(req.query.fila);
            const scope = String(req.query.scope || "locations");
            if (!cemeteryId) return res.status(400).json({ error: "Selecciona un cementerio válido." });
            if (!["locations", "records"].includes(scope)) return res.status(400).json({ error: "Modo de consulta no válido." });
            if (scope === "records" && !pavilion) return res.status(400).json({ error: "Debes seleccionar un pabellón." });
            if (scope === "records" && row && !gallery) return res.status(400).json({ error: "La fila requiere una galería." });

            let query = db.from("sepulturas")
                .select(scope === "locations"
                    ? "id, pabellon, galeria, fila"
                    : "id, serial, cementerio_id, numero_oficial, codigo_original, codigo_inventario, pabellon, galeria, fila, estado, observaciones")
                .eq("cementerio_id", cemeteryId);
            if (pavilion) query = query.eq("pabellon", pavilion);
            if (gallery) query = query.eq("galeria", gallery);
            if (row) query = query.eq("fila", row);
            const selectedVaults = await fetchAllPages(() => query
                .order("pabellon").order("galeria").order("fila").order("id"));

            if (scope === "locations") {
                return res.status(200).json({ authenticated: true, ubicaciones: selectedVaults });
            }
            if (!selectedVaults.length) {
                return res.status(200).json({ authenticated: true, sepulturas: [], fallecidos: [], fotografias: [] });
            }
            const ids = selectedVaults.map(v => v.id);
            const [people, photos] = await Promise.all([
                fetchByVaultIds(
                    chunk => db.from("fallecidos")
                        .select("id, sepultura_id, nombre_completo, es_nn, identificador_complementario, fecha_nacimiento, fecha_fallecimiento, edad_inscrita, dedicatoria")
                        .in("sepultura_id", chunk).order("nombre_completo").order("id"),
                    ids
                ),
                fetchByVaultIds(
                    chunk => db.from("sepultura_fotos")
                        .select("id, sepultura_id, tipo_fotografia, nombre_original, tipo_archivo, tamano_bytes, creado_en")
                        .in("sepultura_id", chunk).order("id"),
                    ids
                )
            ]);
            return res.status(200).json({ authenticated: true, sepulturas: selectedVaults, fallecidos: people, fotografias: photos });
        }

        const [cemResult, vaults] = await Promise.all([
            db.from("cementerios")
                .select("id, nombre, estado")
                .order("nombre"),

            fetchAllPages(() => db.from("sepulturas")
                .select(`
                    id,
                    serial,
                    cementerio_id,
                    codigo_original,
                    codigo_inventario,
                    numero_oficial,
                    pabellon,
                    galeria,
                    fila,
                    estado,
                    observaciones,
                    creado_en,
                    actualizado_en
                `)
                .order("pabellon")
                .order("galeria")
                .order("fila")
                .order("codigo_inventario")
                .order("id"))
        ]);

        if (cemResult.error) throw cemResult.error;

        const ids = vaults.map(v => v.id);

        let people = [];
        let photos = [];

        if (ids.length) {
            const [peopleRows, photoRows] = await Promise.all([
                fetchByVaultIds(
                    chunk => db.from("fallecidos")
                        .select(`
                            id,
                            sepultura_id,
                            nombre_completo,
                            es_nn,
                            identificador_complementario,
                            fecha_nacimiento,
                            fecha_fallecimiento,
                            edad_inscrita,
                            dedicatoria
                        `)
                        .in("sepultura_id", chunk)
                        .order("nombre_completo")
                        .order("id"),
                    ids
                ),

                fetchByVaultIds(
                    chunk => db.from("sepultura_fotos")
                        .select(`
                            id,
                            sepultura_id,
                            tipo_fotografia,
                            nombre_original,
                            tipo_archivo,
                            tamano_bytes,
                            creado_en
                        `)
                        .in("sepultura_id", chunk)
                        .order("id"),
                    ids
                )
            ]);

            people = peopleRows;
            photos = photoRows;
        }

        return res.status(200).json({
            authenticated: true,
            funcionario: {
                username: funcionario.username,
                rol: funcionario.rol
            },
            cementerios: cemResult.data || [],
            sepulturas: vaults,
            fallecidos: people,
            fotografias: photos
        });

    } catch (error) {
        console.error("[LAPIS VAULTS]", {
            message: error.message,
            code: error.code,
            details: error.details
        });

        return res.status(500).json({
            error: "No fue posible cargar el inventario."
        });
    }
};
