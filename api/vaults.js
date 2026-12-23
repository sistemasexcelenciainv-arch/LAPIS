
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

    // Coincidencias necesita GET (consulta), POST (importación/cortes)
    // y PATCH (actualización de revisiones). El inventario normal sigue siendo GET.
    const requestMode = String(req.query?.mode || req.body?.mode || "");
    const allowedMethods = requestMode === "coincidencias"
        ? ["GET", "POST", "PATCH"]
        : ["GET"];
    if (!allowedMethods.includes(req.method)) {
        res.setHeader("Allow", allowedMethods.join(", "));
        return res.status(405).json({ error: "Método no permitido para esta operación." });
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


        // API auxiliar del módulo Coincidencias. No modifica tablas oficiales.
        if (String(req.query.mode || req.body?.mode || "") === "coincidencias") {
            const audit = row => {
                const raw = String(row.observacion || ""), marker = "[[LAPIS_REVISION]] ";
                if (!raw.startsWith(marker)) return { estado_revision: row.estado || "sin_revisar", revisado_por: null, revisado_en: row.actualizado_en || null, observacion: raw };
                const cut = raw.indexOf("\n");
                try { return { ...JSON.parse(raw.slice(marker.length, cut < 0 ? undefined : cut)), observacion: cut < 0 ? "" : raw.slice(cut + 1) }; }
                catch (_) { return { estado_revision: row.estado || "sin_revisar", revisado_por: null, revisado_en: row.actualizado_en || null, observacion: raw }; }
            };
            const countRows = rows => {
                const c = { total: rows.length, marcadas: 0, sinMarca: 0, sinRevisar: 0, revisadasSinCoincidencia: 0, pendientesValidacion: 0, confirmadas: 0, parciales: 0, discrepancias: 0, conVariantes: 0, porEmpleado: {} };
                rows.forEach(r => {
                    const a = audit(r), marked = r.marca_coincidencia === true;
                    if (marked) { c.marcadas++; const e = r.empleado || "Sin asignar"; c.porEmpleado[e] = (c.porEmpleado[e] || 0) + 1; } else c.sinMarca++;
                    if (r.estado === "confirmada") c.confirmadas++;
                    else if (r.estado === "parcial") c.parciales++;
                    else if (r.estado === "discrepancia") c.discrepancias++;
                    else if (a.estado_revision === "revisada_sin_coincidencia") c.revisadasSinCoincidencia++;
                    else if (a.estado_revision === "pendiente_validacion" || (marked && a.estado_revision !== "sin_revisar")) c.pendientesValidacion++;
                    else c.sinRevisar++;
                    if (String(r.datos_origen?.diferencias_entre_archivos).toLowerCase() === "true") c.conVariantes++;
                });
                return c;
            };
            if (req.method === "GET") {
                let lotes, registros, cortes;
                try { lotes = await fetchAllPages(() => db.from("lapis_conciliacion_lotes").select("*").order("creado_en", { ascending: false })); }
                catch (e) { console.error("[LAPIS COINCIDENCIAS GET] lotes", e); return res.status(500).json({ error: "Falló la consulta de lotes de Coincidencias.", etapa: "lotes", codigo: e.code || null }); }
                try { registros = await fetchAllPages(() => db.from("lapis_conciliacion_registros").select("*").order("creado_en", { ascending: false })); }
                catch (e) { console.error("[LAPIS COINCIDENCIAS GET] registros", e); return res.status(500).json({ error: "Falló la consulta de registros de Coincidencias.", etapa: "registros", codigo: e.code || null }); }
                let cortesError = null;
                try { cortes = await fetchAllPages(() => db.from("lapis_conciliacion_cortes").select("*").order("fecha_corte", { ascending: false })); }
                catch (e) {
                    console.error("[LAPIS COINCIDENCIAS GET] cortes no disponibles; se continúa sin histórico", { message: e.message, code: e.code, details: e.details });
                    cortes = [];
                    cortesError = { etapa: "cortes", codigo: e.code || null, mensaje: "El histórico de cortes no está disponible por permisos de base de datos. Las coincidencias y las importaciones siguen funcionando." };
                }
                const base = lotes.find(l => l.empleado === "Base maestra de cinco archivos");
                const baseRows = base ? registros.filter(r => String(r.lote_id) === String(base.id)) : [];
                const cobertura = countRows(baseRows);
                const fuente = baseRows.map(r => {
                    const d = r.datos_origen || {}, a = audit(r);
                    let variantes = {};
                    try { variantes = typeof d.variantes_fuente_json === "string" ? JSON.parse(d.variantes_fuente_json) : (d.variantes_fuente_json || {}); } catch (_) {}
                    return { ...r, fila_excel: r.fila_origen, datos_origen: d, variantes_fuente: variantes,
                        tiene_variantes: String(d.diferencias_entre_archivos).toLowerCase() === "true",
                        estado_revision: a.estado_revision, revisado_por: a.revisado_por, revisado_en: a.revisado_en, observacion: a.observacion };
                });
                const resumen = { total: registros.length, pendiente: 0, confirmada: 0, parcial: 0, discrepancia: 0 };
                registros.forEach(r => { resumen[r.estado] = (resumen[r.estado] || 0) + 1; });
                return res.status(200).json({ authenticated: true, funcionario: { username: funcionario.username, rol: funcionario.rol }, lotes, registros, resumen, fuente, cobertura, cortes, advertencia: cortesError });
            }
            if (req.method === "POST") {
                const body = req.body || {};
                if (body.action === "snapshot") {
                    const { data: base, error: e } = await db.from("lapis_conciliacion_lotes").select("id").eq("empleado", "Base maestra de cinco archivos").order("creado_en", { ascending: false }).limit(1).maybeSingle();
                    if (e) throw e;
                    if (!base) return res.status(409).json({ error: "Primero debes cargar la base maestra de 3.365 filas." });
                    const source = await fetchAllPages(() => db.from("lapis_conciliacion_registros").select("estado,marca_coincidencia,empleado,observacion,actualizado_en,datos_origen").eq("lote_id", base.id));
                    const c = countRows(source);
                    const { data, error } = await db.from("lapis_conciliacion_cortes").insert({
                        etiqueta: String(body.etiqueta || ("Corte semanal · " + new Date().toLocaleDateString("es-CO"))).slice(0,120),
                        creado_por: funcionario.username, total_excel: c.total, coincidencias_marcadas: c.marcadas, sin_marca: c.sinMarca,
                        sin_revisar: c.sinRevisar, revisadas_sin_coincidencia: c.revisadasSinCoincidencia,
                        pendientes_validacion: c.pendientesValidacion, confirmadas: c.confirmadas, parciales: c.parciales,
                        discrepancias: c.discrepancias, con_variantes: c.conVariantes, detalle_por_empleado: c.porEmpleado
                    }).select("*").single();
                    if (error) throw error;
                    return res.status(201).json({ success: true, corte: data });
                }
                if (body.action === "import_blue_cases") {
                    const fingerprint = String(body.huella_archivo || "").trim(), filename = String(body.nombre_archivo || "").trim().slice(0,255);
                    const input = Array.isArray(body.registros) ? body.registros : [];
                    if (!fingerprint || !filename || input.length !== 491) return res.status(400).json({ error: "La importación debe contener exactamente 491 casos azules." });
                    const { data: existing, error: de } = await db.from("lapis_conciliacion_lotes").select("id").eq("huella_archivo", fingerprint).maybeSingle();
                    if (de) throw de;
                    if (existing) {
                        const { count, error: countError } = await db.from("lapis_conciliacion_registros").select("id", { count: "exact", head: true }).eq("lote_id", existing.id);
                        if (countError) throw countError;
                        if (Number(count || 0) === 491) return res.status(200).json({ success: true, ya_importado: true, importados: 491, lote_id: existing.id, clasificacion: "sin_coincidencia" });
                        return res.status(409).json({ error: "El archivo tiene un lote previo incompleto (" + Number(count || 0) + " de 491 registros). No se duplicó ni se modificó." });
                    }
                    const allowed = new Set(["Vanessa","Valery","Helen"]);
                    if (input.some(r => !allowed.has(String(r.empleado||"")) || !Number.isInteger(Number(r.fila_origen)) || Number(r.fila_origen)<2 || !String(r.nombre||"").trim()))
                        return res.status(400).json({ error: "Hay casos sin auxiliar, fila Excel o nombre válido." });
                    const { data: lot, error: le } = await db.from("lapis_conciliacion_lotes").insert({
                        nombre_archivo: filename, empleado: "Casos azules: Vanessa, Valery y Helen", importado_por: funcionario.username,
                        total_registros: input.length, huella_archivo: fingerprint
                    }).select("id").single();
                    if (le) throw le;
                    const clean = input.map(r => ({
                        lote_id: lot.id, empleado: String(r.empleado), personal: String(r.personal||"").slice(0,150),
                        archivo_origen: String(r.archivo_origen||"").slice(0,255), hoja_origen: "Hoja1",
                        fila_origen: Number(r.fila_origen), celdas_marcadas: "Fila identificada como azul en el Excel fuente",
                        colores_detectados: String(r.colores_detectados||"AZUL · sin coincidencia").slice(0,1000),
                        numero_celdas_marcadas: 0, marca_coincidencia: false,
                        fecha_inh: "", licencia: String(r.licencia||"").slice(0,150), protocolo: String(r.protocolo||"").slice(0,150),
                        nombre_externo: String(r.nombre||"").slice(0,300), cementerio_externo: String(r.cementerio||"").slice(0,100),
                        sector_externo: String(r.sector||"").slice(0,100), pabellon_externo: String(r.pabellon||"").slice(0,100),
                        galeria_externa: String(r.galeria||"").slice(0,100), lugar_inh: String(r.lugar_inh||"").slice(0,150),
                        lugar_no: String(r.lugar_no||"").slice(0,100), fila_externa: String(r.fila||"").slice(0,100),
                        estado: "pendiente", observacion: String(r.observacion||"").slice(0,3000),
                        datos_origen: { clasificacion_visual: "AZUL · SIN COINCIDENCIA", archivo_fuente: String(r.archivo_origen||""), fila_excel: Number(r.fila_origen) }
                    }));
                    try {
                        for (let i=0;i<clean.length;i+=200) { const { error } = await db.from("lapis_conciliacion_registros").insert(clean.slice(i,i+200)); if (error) throw error; }
                    } catch (e) { await db.from("lapis_conciliacion_lotes").delete().eq("id",lot.id); throw e; }
                    return res.status(201).json({ success:true, lote_id:lot.id, importados:clean.length, clasificacion:"sin_coincidencia" });
                }
                if (body.action === "import_base") {
                    const fingerprint = String(body.huella_archivo || "").trim(), filename = String(body.nombre_archivo || "").trim().slice(0,255);
                    const total = Number(body.total_registros), start = Number(body.inicio || 0), batch = Array.isArray(body.registros) ? body.registros : [];
                    if (!fingerprint || !filename || total !== 3365 || !batch.length || batch.length > 200 || !Number.isInteger(start) || start < 0 || start + batch.length > total)
                        return res.status(400).json({ error: "Carga inválida. Se esperan 3.365 filas en lotes de hasta 200." });
                    let { data: lot, error: findError } = await db.from("lapis_conciliacion_lotes").select("id").eq("huella_archivo", fingerprint).maybeSingle();
                    if (findError) throw findError;
                    if (!lot) {
                        const created = await db.from("lapis_conciliacion_lotes").insert({ nombre_archivo: filename, empleado: "Base maestra de cinco archivos", importado_por: funcionario.username, total_registros: total, huella_archivo: fingerprint }).select("id").single();
                        if (created.error) throw created.error; lot = created.data;
                    }
                    const clean = batch.map(r => {
                        const d = r.datos_origen && typeof r.datos_origen === "object" ? r.datos_origen : {};
                        return { lote_id: lot.id, empleado: r.marca_coincidencia === true ? String(r.empleado_coincidencia || "Sin asignar").slice(0,100) : "Sin asignar",
                            personal: String(d.Personal || "").slice(0,150), archivo_origen: filename, hoja_origen: "Base completa", fila_origen: Number(r.fila_excel),
                            celdas_marcadas: String(r.celdas_marcadas || "").slice(0,3000), colores_detectados: String(r.colores_detectados || "").slice(0,1000),
                            numero_celdas_marcadas: Number(r.numero_celdas_marcadas) || 0, marca_coincidencia: r.marca_coincidencia === true,
                            fecha_inh: String(d.fecha_inh || "").slice(0,100), licencia: String(d.licencia || "").slice(0,150), protocolo: String(d.protocolo || "").slice(0,150),
                            nombre_externo: String(d.nombre || "").slice(0,300), adulto_parvulo: String(d.adulto_parvulo || "").slice(0,100),
                            cementerio_externo: String(d.cementerio || "").slice(0,100), sector_externo: String(d.sector || "").slice(0,100),
                            pabellon_externo: String(d.pabellon || "").slice(0,100), galeria_externa: String(d.galeria || "").slice(0,100),
                            lugar_inh: String(d.lugar_inh || "").slice(0,150), lugar_no: String(d.lugar_no || "").slice(0,100),
                            fila_externa: String(d.fila || "").slice(0,100), datos_origen: { ...d, variantes_fuente_json: JSON.stringify(r.variantes_fuente || {}), diferencias_entre_archivos: r.tiene_variantes === true ? "true" : "false" },
                            estado: "pendiente", observacion: "" };
                    });
                    if (clean.some(r => !Number.isInteger(r.fila_origen) || r.fila_origen < 2 || r.fila_origen > 3366))
                        return res.status(400).json({ error: "Hay números de fila Excel inválidos." });
                    const { error } = await db.from("lapis_conciliacion_registros").upsert(clean, { onConflict: "lote_id,fila_origen", ignoreDuplicates: true });
                    if (error) throw error;
                    const { count, error: ce } = await db.from("lapis_conciliacion_registros").select("id", { count: "exact", head: true }).eq("lote_id", lot.id);
                    if (ce) throw ce;
                    return res.status(200).json({ success: true, lote_id: lot.id, recibidos: batch.length, almacenados: count || 0, total });
                }
                const employee = String(body.empleado || "").trim().slice(0,100), filename = String(body.nombre_archivo || "").trim().slice(0,255), fingerprint = String(body.huella_archivo || "").trim();
                const input = Array.isArray(body.registros) ? body.registros : [];
                if (!employee || !filename || !fingerprint || !input.length || input.length > 2000) return res.status(400).json({ error: "Importación inválida: se requieren empleado, archivo y hasta 2.000 registros." });
                const { data: existing, error: de } = await db.from("lapis_conciliacion_lotes").select("id").eq("huella_archivo", fingerprint).maybeSingle();
                if (de) throw de; if (existing) return res.status(409).json({ error: "Este archivo ya fue importado." });
                const { data: lot, error: le } = await db.from("lapis_conciliacion_lotes").insert({ nombre_archivo: filename, empleado: employee, importado_por: funcionario.username, total_registros: input.length, huella_archivo: fingerprint }).select("id").single();
                if (le) throw le;
                const clean = input.map(r => ({ lote_id: lot.id, empleado: String(r.empleado || employee).slice(0,100), personal: String(r.personal || "").slice(0,150),
                    archivo_origen: String(r.archivo_origen || "").slice(0,255), hoja_origen: String(r.hoja_origen || "").slice(0,150),
                    fila_origen: Number.isInteger(Number(r.fila_origen)) ? Number(r.fila_origen) : null, celdas_marcadas: String(r.celdas_marcadas || "").slice(0,3000),
                    colores_detectados: String(r.colores_detectados || "").slice(0,1000), numero_celdas_marcadas: Number(r.numero_celdas_marcadas) || 0, marca_coincidencia: true,
                    fecha_inh: String(r.fecha_inh || "").slice(0,100), licencia: String(r.licencia || "").slice(0,150), protocolo: String(r.protocolo || "").slice(0,150),
                    nombre_externo: String(r.nombre || "").slice(0,300), adulto_parvulo: String(r.adulto_parvulo || "").slice(0,100), cementerio_externo: String(r.cementerio || "").slice(0,100),
                    sector_externo: String(r.sector || "").slice(0,100), pabellon_externo: String(r.pabellon || "").slice(0,100), galeria_externa: String(r.galeria || "").slice(0,100),
                    lugar_inh: String(r.lugar_inh || "").slice(0,150), lugar_no: String(r.lugar_no || "").slice(0,100), fila_externa: String(r.fila || "").slice(0,100),
                    datos_origen: r.datos_origen && typeof r.datos_origen === "object" ? r.datos_origen : {} }));
                try {
                    for (let i = 0; i < clean.length; i += 200) { const { error } = await db.from("lapis_conciliacion_registros").insert(clean.slice(i, i + 200)); if (error) throw error; }
                } catch (e) { await db.from("lapis_conciliacion_lotes").delete().eq("id", lot.id); throw e; }
                return res.status(201).json({ success: true, lote_id: lot.id, importados: clean.length });
            }
            if (req.method === "PATCH") {
                const body = req.body || {}, allowed = ["sin_revisar","revisada_sin_coincidencia","pendiente_validacion","pendiente","confirmada","parcial","discrepancia"];
                const requested = body.estado_revision || body.estado;
                if (!body.id || !allowed.includes(requested)) return res.status(400).json({ error: "Estado o registro no válido." });
                const now = new Date().toISOString(), storedState = ["confirmada","parcial","discrepancia"].includes(requested) ? requested : "pendiente";
                const metadata = { estado_revision: requested, revisado_por: funcionario.username, revisado_en: now };
                const storedObservation = "[[LAPIS_REVISION]] " + JSON.stringify(metadata) + "\n" + String(body.observacion || "").slice(0,1600);
                const { data, error } = await db.from("lapis_conciliacion_registros").update({ estado: storedState, observacion: storedObservation, actualizado_en: now })
                    .eq("id", body.id).select("id,estado,observacion,actualizado_en").single();
                if (error) throw error;
                return res.status(200).json({ success: true, registro: data });
            }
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
        console.error("[LAPIS VAULTS]", { message: error.message, code: error.code, details: error.details, mode: String(req.query.mode || req.body?.mode || "") });
        const mode = String(req.query.mode || req.body?.mode || "");
        if (mode === "coincidencias" && ["PGRST205","42P01"].includes(String(error.code || ""))) {
            return res.status(503).json({ code: "COINCIDENCIAS_SCHEMA_REQUIRED", error: "Faltan las tablas auxiliares de Coincidencias. El inventario oficial no se ha modificado; aplica la migración SQL correspondiente." });
        }
        return res.status(500).json({ error: mode === "coincidencias" ? "No fue posible consultar Coincidencias." : "No fue posible cargar el inventario." });
    }
};
