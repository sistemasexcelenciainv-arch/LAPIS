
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

    if (!["GET", "POST", "PATCH"].includes(req.method)) {
        res.setHeader("Allow", "GET, POST, PATCH");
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

        if (String(req.query.mode || req.body?.mode || "") === "coincidencias") {
            if (req.method === "GET") {
                const [lotsResult, rowsResult] = await Promise.all([
                    db.from("lapis_conciliacion_lotes").select("id,nombre_archivo,empleado,importado_por,total_registros,creado_en").order("creado_en", { ascending: false }),
                    db.from("lapis_conciliacion_registros").select("*").order("creado_en", { ascending: false }).range(0, 4999)
                ]);
                if (lotsResult.error) throw lotsResult.error;
                if (rowsResult.error) throw rowsResult.error;
                const lots = lotsResult.data || [], rows = rowsResult.data || [];
                const baseLot = lots.find(l => l.empleado === "Base maestra de cinco archivos");
                const baseRows = baseLot ? rows.filter(r => r.lote_id === baseLot.id) : [];
                const resumen = { total: rows.length, pendiente: 0, confirmada: 0, parcial: 0, discrepancia: 0 };
                rows.forEach(row => { resumen[row.estado] = (resumen[row.estado] || 0) + 1; });
                const cobertura = { total: baseRows.length, marcadas: 0, sinMarca: 0, sinRevisar: 0, pendientesValidacion: 0, confirmadas: 0, parciales: 0, discrepancias: 0, conVariantes: 0, porEmpleado: {} };
                const fuente = baseRows.map(row => {
                    const data = row.datos_origen || {};
                    const marked = row.marca_coincidencia === true;
                    if (marked) { cobertura.marcadas++; const name=row.empleado || "Sin asignar"; cobertura.porEmpleado[name]=(cobertura.porEmpleado[name]||0)+1; }
                    else cobertura.sinMarca++;
                    if (row.estado === "confirmada") cobertura.confirmadas++;
                    else if (row.estado === "parcial") cobertura.parciales++;
                    else if (row.estado === "discrepancia") cobertura.discrepancias++;
                    else if (row.estado === "pendiente") { if(marked)cobertura.pendientesValidacion++; else cobertura.sinRevisar++; }
                    let variants={}; try { variants=JSON.parse(data.variantes_fuente_json || "{}"); } catch (_) {}
                    return { id:row.id, base_lote_id:row.lote_id, fila_excel:row.fila_origen, datos_origen:data,
                        variantes_fuente:variants, marca_coincidencia:marked, empleado_coincidencia:marked?row.empleado:null,
                        tiene_variantes:String(data.diferencias_entre_archivos).toLowerCase()==="true",
                        estado_revision:row.estado, revisado_por:null, revisado_en:row.actualizado_en,
                        observacion:row.observacion, fila_origen:row.fila_origen, empleado:row.empleado };
                });
                return res.status(200).json({ authenticated: true, lotes: lots, registros: rows, resumen, fuente, cobertura, cortes: [] });
            }
            if (req.method === "POST") {
                const body = req.body || {};
                if (body.action === "import_base") {
                    const fingerprint=String(body.huella_archivo||"").trim(), filename=String(body.nombre_archivo||"").trim().slice(0,255);
                    const total=Number(body.total_registros), start=Number(body.inicio||0), batch=Array.isArray(body.registros)?body.registros:[];
                    if(!fingerprint||!filename||total!==3365||!batch.length||batch.length>200||start<0||start+batch.length>total)
                        return res.status(400).json({error:"Carga inválida. Se esperan 3.365 filas en lotes de hasta 200."});
                    let {data:lot,error:findError}=await db.from("lapis_conciliacion_lotes").select("id,total_registros").eq("huella_archivo",fingerprint).maybeSingle();
                    if(findError)throw findError;
                    if(!lot){
                        const created=await db.from("lapis_conciliacion_lotes").insert({nombre_archivo:filename,empleado:"Base maestra de cinco archivos",importado_por:funcionario.username,total_registros:total,huella_archivo:fingerprint}).select("id,total_registros").single();
                        if(created.error)throw created.error; lot=created.data;
                    }
                    const clean=batch.map(r=>{
                        const d=r.datos_origen&&typeof r.datos_origen==="object"?r.datos_origen:{};
                        return {lote_id:lot.id,empleado:r.marca_coincidencia?String(r.empleado_coincidencia||"Sin asignar").slice(0,100):"Sin asignar",
                            personal:String(d.Personal||"").slice(0,150),archivo_origen:filename,hoja_origen:"Base completa",
                            fila_origen:Number(r.fila_excel),celdas_marcadas:String(r.celdas_marcadas||"").slice(0,3000),
                            colores_detectados:String(r.colores_detectados||"").slice(0,1000),
                            numero_celdas_marcadas:Number(r.numero_celdas_marcadas)||0,marca_coincidencia:r.marca_coincidencia===true,
                            fecha_inh:String(d.fecha_inh||"").slice(0,100),licencia:String(d.licencia||"").slice(0,150),
                            protocolo:String(d.protocolo||"").slice(0,150),nombre_externo:String(d.nombre||"").slice(0,300),
                            adulto_parvulo:String(d.adulto_parvulo||"").slice(0,100),cementerio_externo:String(d.cementerio||"").slice(0,100),
                            sector_externo:String(d.sector||"").slice(0,100),pabellon_externo:String(d.pabellon||"").slice(0,100),
                            galeria_externa:String(d.galeria||"").slice(0,100),lugar_inh:String(d.lugar_inh||"").slice(0,150),
                            lugar_no:String(d.lugar_no||"").slice(0,100),fila_externa:String(d.fila||"").slice(0,100),
                            datos_origen:{...d,variantes_fuente_json:JSON.stringify(r.variantes_fuente||{}),diferencias_entre_archivos:r.tiene_variantes===true?"true":"false"},
                            estado:r.marca_coincidencia===true?"pendiente":"pendiente",observacion:""};
                    });
                    if(clean.some(r=>!Number.isInteger(r.fila_origen)||r.fila_origen<2||r.fila_origen>3366))return res.status(400).json({error:"Hay números de fila Excel inválidos."});
                    const inserted=await db.from("lapis_conciliacion_registros").upsert(clean,{onConflict:"lote_id,fila_origen",ignoreDuplicates:true});
                    if(inserted.error)throw inserted.error;
                    const {count,error:countError}=await db.from("lapis_conciliacion_registros").select("id",{count:"exact",head:true}).eq("lote_id",lot.id);
                    if(countError)throw countError;
                    return res.status(200).json({success:true,lote_id:lot.id,recibidos:batch.length,almacenados:count||0,total});
                }
                if (body.action === "snapshot") {
                    return res.status(409).json({ error: "El histórico semanal no está disponible con las tablas actuales. No se guardó ningún corte." });
                }
                const empleado = String(body.empleado || "").trim().slice(0, 100);
                const nombre_archivo = String(body.nombre_archivo || "").trim().slice(0, 255);
                const huella_archivo = String(body.huella_archivo || "").trim();
                const registros = Array.isArray(body.registros) ? body.registros : [];
                if (!empleado || !nombre_archivo || !huella_archivo || !registros.length || registros.length > 2000) return res.status(400).json({ error: "Importación inválida: se requieren empleado, archivo y hasta 2.000 registros." });
                const { data: existing, error: dupError } = await db.from("lapis_conciliacion_lotes").select("id").eq("huella_archivo", huella_archivo).maybeSingle();
                if (dupError) throw dupError;
                if (existing) return res.status(409).json({ error: "Este archivo ya fue importado." });
                const { data: lot, error: lotError } = await db.from("lapis_conciliacion_lotes").insert({ nombre_archivo, empleado, importado_por: funcionario.username, total_registros: registros.length, huella_archivo }).select("id").single();
                if (lotError) throw lotError;
                const clean = registros.map(r => ({
                    lote_id: lot.id,
                    empleado: String(r.empleado || empleado).trim().slice(0, 100),
                    personal: String(r.personal || "").slice(0, 150),
                    archivo_origen: String(r.archivo_origen || "").slice(0, 255),
                    hoja_origen: String(r.hoja_origen || "").slice(0, 150),
                    fila_origen: Number.isInteger(Number(r.fila_origen)) ? Number(r.fila_origen) : null,
                    celdas_marcadas: String(r.celdas_marcadas || "").slice(0, 3000),
                    colores_detectados: String(r.colores_detectados || "").slice(0, 1000),
                    numero_celdas_marcadas: Number.isInteger(Number(r.numero_celdas_marcadas)) ? Number(r.numero_celdas_marcadas) : null,
                    marca_coincidencia: true,
                    fecha_inh: String(r.fecha_inh || "").slice(0, 100),
                    licencia: String(r.licencia || "").slice(0, 150),
                    protocolo: String(r.protocolo || "").slice(0, 150),
                    nombre_externo: String(r.nombre || "").slice(0, 300),
                    adulto_parvulo: String(r.adulto_parvulo || "").slice(0, 100),
                    cementerio_externo: String(r.cementerio || "").slice(0, 100),
                    sector_externo: String(r.sector || "").slice(0, 100),
                    pabellon_externo: String(r.pabellon || "").slice(0, 100),
                    galeria_externa: String(r.galeria || "").slice(0, 100),
                    lugar_inh: String(r.lugar_inh || "").slice(0, 150),
                    lugar_no: String(r.lugar_no || "").slice(0, 150),
                    fila_externa: String(r.fila || "").slice(0, 100),
                    datos_origen: r.datos_origen && typeof r.datos_origen === "object" ? r.datos_origen : {}
                }));
                for (let i = 0; i < clean.length; i += 200) {
                    const result = await db.from("lapis_conciliacion_registros").insert(clean.slice(i, i + 200));
                    if (result.error) { await db.from("lapis_conciliacion_lotes").delete().eq("id", lot.id); throw result.error; }
                }
                return res.status(201).json({ success: true, lote_id: lot.id, importados: clean.length });
            }
            if (req.method === "PATCH") {
                const body = req.body || {};
                if (body.fila_excel && ["sin_revisar","revisada_sin_coincidencia","pendiente_validacion","confirmada","parcial","discrepancia"].includes(body.estado_revision)) {
                    const update = await db.from("lapis_conciliacion_fuente").update({
                        estado_revision: body.estado_revision, observacion: String(body.observacion || "").slice(0,2000),
                        revisado_por: funcionario.username, revisado_en: new Date().toISOString(), actualizado_en: new Date().toISOString()
                    }).eq("fila_excel", Number(body.fila_excel)).select("id,fila_excel,estado_revision,revisado_por,revisado_en,observacion").single();
                    if (update.error) throw update.error;
                    const legacyState = body.estado_revision === "confirmada" ? "confirmada" : body.estado_revision === "parcial" ? "parcial" : body.estado_revision === "discrepancia" ? "discrepancia" : "pendiente";
                    await db.from("lapis_conciliacion_registros").update({ estado: legacyState, observacion: String(body.observacion || "").slice(0,2000), actualizado_en: new Date().toISOString() }).eq("fila_origen", Number(body.fila_excel));
                    return res.status(200).json({ success: true, registro: update.data });
                }
                if (!body.id || !["pendiente","confirmada","parcial","discrepancia"].includes(body.estado)) return res.status(400).json({ error: "Estado o registro no válido." });
                const result = await db.from("lapis_conciliacion_registros").update({ estado: body.estado, observacion: String(body.observacion || "").slice(0,2000), actualizado_en: new Date().toISOString() }).eq("id", body.id).select("id,estado,observacion").single();
                if (result.error) thr            if (req.method === "PATCH") {
                const body=req.body||{};
                if(!body.id||!["pendiente","confirmada","parcial","discrepancia"].includes(body.estado))
                    return res.status(400).json({error:"Estado o registro no válido. La tabla actual admite pendiente, confirmada, parcial y discrepancia."});
                const note=String(body.observacion||"").slice(0,2000);
                const result=await db.from("lapis_conciliacion_registros").update({
                    estado:body.estado,observacion:note,actualizado_en:new Date().toISOString()
                }).eq("id",body.id).select("id,estado,observacion,actualizado_en").single();
                if(result.error)throw result.error;
                return res.status(200).json({success:true,registro:result.data});
            }
            }
        }
        // Datos de estudios e informes, integrados en esta función existente
        // para no añadir una nueva Serverless Function al proyecto.
        if (String(req.query.mode || "") === "reports") {
            const [cemResult, vaultRows, peopleRows] = await Promise.all([
                db.from("cementerios").select("id, nombre, estado").order("nombre"),
                fetchAllPages(() => db.from("sepulturas")
                    .select("id, serial, cementerio_id, estado, creado_en, actualizado_en")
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
                    : "id, serial, cementerio_id, codigo_original, codigo_inventario, pabellon, galeria, fila, estado, observaciones")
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
            details: error.details,
            mode: String(req.query.mode || req.body?.mode || "")
        });

        const requestMode = String(req.query.mode || req.body?.mode || "");
        const missingCoincidenciasSchema =
            requestMode === "coincidencias" &&
            ["PGRST205", "42P01"].includes(String(error.code || ""));

        if (missingCoincidenciasSchema) {
            return res.status(503).json({
                code: "COINCIDENCIAS_SCHEMA_REQUIRED",
                error: "El módulo Coincidencias todavía no tiene sus tablas auxiliares en la base de datos. El inventario oficial no se ha modificado. Para habilitar importación e historial se requiere aplicar la migración SQL de Coincidencias."
            });
        }

        return res.status(500).json({
            error: requestMode === "coincidencias"
                ? "No fue posible consultar el módulo Coincidencias. Revisa los registros de Vercel."
                : "No fue posible cargar el inventario."
        });
    }
};
