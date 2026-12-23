(() => {
"use strict";
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
let root=null, rows=[], lots=[], inventory=null, selected=null, user=null, sourceRows=[], coverage={}, cuts=[], activeView="team", viewRows=[];
const styles = `
#lapisCoincidencias{position:fixed;inset:0;z-index:950000;overflow:auto;background:#f3f6fa;color:#172033;font:14px Inter,Arial,sans-serif}
#lapisCoincidencias *{box-sizing:border-box}.lc-wrap{max-width:1450px;margin:auto;padding:24px}
.lc-head{display:flex;justify-content:space-between;align-items:center;gap:15px;margin-bottom:20px}.lc-head h2{margin:0;font-size:25px;font-weight:850}.lc-muted{color:#64748b;font-size:12px}
.lc-btn{border:0;border-radius:10px;padding:10px 14px;background:#1d4ed8;color:white;font-weight:750;cursor:pointer}.lc-btn.alt{background:#fff;color:#334155;border:1px solid #dbe3ed}.lc-cards{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin:18px 0}
.lc-card,.lc-panel{background:white;border:1px solid #e1e8f0;border-radius:15px;padding:16px}.lc-card strong{display:block;font-size:25px}.lc-card span{font-size:11px;color:#64748b}
.lc-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(330px,.75fr);gap:15px}.lc-filters{display:grid;grid-template-columns:1fr 180px 170px;gap:9px;margin-bottom:12px}
.lc-input,.lc-select,.lc-textarea{width:100%;padding:10px 12px;border:1px solid #dbe3ed;border-radius:9px;background:white;color:#172033;font:inherit}
.lc-tablewrap{overflow:auto}.lc-table{width:100%;border-collapse:collapse;font-size:12px}.lc-table th,.lc-table td{padding:11px 9px;border-bottom:1px solid #edf1f5;text-align:left;vertical-align:top}.lc-table th{color:#64748b;font-size:10px;text-transform:uppercase;letter-spacing:.04em;background:#f8fafc}
.lc-row{cursor:pointer}.lc-row:hover{background:#f5f9fc}.lc-row.active{background:#eaf4fb}.lc-badge{display:inline-block;padding:4px 8px;border-radius:30px;font-size:10px;font-weight:800;background:#eef2f7;color:#475569}.lc-confirmada{background:#dcfce7;color:#166534}.lc-parcial{background:#fef3c7;color:#92400e}.lc-discrepancia{background:#fee2e2;color:#991b1b}
.lc-workload{margin:-4px 0 15px}.lc-workhead{display:flex;justify-content:space-between;align-items:center;gap:15px}.lc-worktotal{text-align:right}.lc-worktotal strong{display:block;font-size:23px}.lc-worktotal span,.lc-worknums span,.lc-employee small{display:block;color:#64748b;font-size:11px}.lc-progress{height:10px;border-radius:20px;background:#e2e8f0;overflow:hidden;margin:14px 0}.lc-progress span{display:block;height:100%;background:#16a34a;border-radius:20px}.lc-worknums{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.lc-worknums strong{font-size:19px}.lc-employees{display:grid;grid-template-columns:repeat(5,1fr);gap:9px;margin-top:14px}.lc-employee{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:11px}.lc-employee span{display:block;font-size:12px;color:#64748b}.lc-employee b{display:block;font-size:20px}.lc-detail h3{margin:0 0 12px;font-size:17px}.lc-compare{display:grid;grid-template-columns:1fr 1fr;gap:9px}.lc-source{padding:12px;border:1px solid #e3eaf1;border-radius:11px;background:#f9fbfd;min-width:0}.lc-source b{display:block;margin-bottom:8px;font-size:11px;color:#31556b}.lc-kv{margin:7px 0;font-size:12px;overflow-wrap:anywhere}.lc-kv span{display:block;color:#7b8794;font-size:10px}
.lc-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.lc-import{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.lc-help{padding:12px;border-radius:10px;background:#eff6ff;color:#1e40af;font-size:11px;line-height:1.5;margin:12px 0}.lc-empty{padding:35px;text-align:center;color:#64748b}.lc-textarea{min-height:75px;resize:vertical}
.lc-workload{margin:-4px 0 15px}.lc-cuts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:9px}.lc-cut{border:1px solid #e2e8f0;border-radius:9px;padding:10px;background:#f8fafc}.lc-cut>*{display:block;margin:3px 0}.lc-cut span,.lc-cut small{font-size:11px;color:#64748b}@media(max-width:900px){.lc-grid{grid-template-columns:1fr}.lc-cards{grid-template-columns:repeat(3,1fr)}.lc-employees{grid-template-columns:repeat(3,1fr)}}@media(max-width:600px){.lc-workhead{align-items:flex-start;flex-direction:column}.lc-worktotal{text-align:left}.lc-worknums{grid-template-columns:1fr 1fr}.lc-employees{grid-template-columns:repeat(2,1fr)}.lc-wrap{padding:14px}.lc-head{align-items:flex-start;flex-direction:column}.lc-cards{grid-template-columns:repeat(2,1fr)}.lc-filters{grid-template-columns:1fr}.lc-compare{grid-template-columns:1fr}}
`;
function isBlueCase(r){const color=norm(r.colores_detectados||"");return /(^| )(azul|blue)( |$)/.test(color)||/(#0000ff|#0070c0|#5b9bd5|#00b0f0|#1f4e78|#a5e8f0)/i.test(String(r.colores_detectados||""));}
function employeeName(r){const d=r.datos_origen||{};const raw=String(r.empleado||d.empleado_coincidencia||d.auxiliar||"Sin asignar").trim()||"Sin asignar";return norm(raw)==="gelen"?"Helen":raw;}
function badge(status){const names={pendiente:"Por validar",sin_revisar:"Sin revisar",revisada_sin_coincidencia:"Revisada · sin coincidencia",pendiente_validacion:"Por validar",confirmada:"Confirmada",parcial:"Parcial",discrepancia:"Discrepancia"};return '<span class="lc-badge lc-'+esc(status)+'">'+(names[status]||"Pendiente")+"</span>"}
function locationText(r){return [r.cementerio_externo,r.sector_externo,r.pabellon_externo,r.galeria_externa,r.lugar_inh,r.lugar_no].filter(Boolean).join(" · ")||"Sin ubicación en Excel"}
function locationNumber(value){
 const parts=String(value??"").match(/\d+/g);
 return parts ? Number(parts[parts.length-1]) : null;
}
function matchInventory(r){
 if(!inventory?.sepulturas)return [];
 const pavilion=locationNumber(r.pabellon_externo);
 const gallery=locationNumber(r.galeria_externa);
 const row=locationNumber(r.fila_externa);
 if(pavilion===null)return [];
 const candidates=inventory.sepulturas.filter(v=>{
  const sameP=locationNumber(v.pabellon)===pavilion;
  const sameG=gallery===null||locationNumber(v.galeria)===gallery;
  const sameF=row===null||locationNumber(v.fila)===row;
  return sameP && sameG && sameF;
 });
 return candidates.slice(0,10).map(v=>({...v,people:(inventory.fallecidos||[]).filter(p=>String(p.sepultura_id)===String(v.id))}));
}
async function load(){
 const res=await fetch("/api/vaults?mode=coincidencias",{credentials:"same-origin",cache:"no-store"});
 const data=await res.json();if(!res.ok)throw new Error((data.error||"No se pudieron cargar las coincidencias.")+(data.etapa?" [Etapa: "+data.etapa+"]":"")+(data.codigo?" [Código: "+data.codigo+"]":""));
 rows=data.registros||[];lots=data.lotes||[];sourceRows=data.fuente||[];coverage=data.cobertura||{};cuts=data.cortes||[];render();
}
async function loadInventory(){
 const res=await fetch("/api/vaults",{credentials:"same-origin",cache:"no-store"});
 const data=await res.json();
 if(!res.ok) throw new Error(data.error || "No fue posible consultar el inventario oficial de LAPIS.");
 inventory=data;
}
function sourceFor(r){return sourceRows.find(x=>String(x.id)===String(r.id));}
function displayStatus(r){const src=sourceFor(r);return src?.estado_revision || r.estado || "pendiente";}
function sourceRecord(src){const d=src.datos_origen||{};return {...src,nombre_externo:src.nombre_externo||d.nombre||"",licencia:src.licencia||d.licencia||"",protocolo:src.protocolo||d.protocolo||"",cementerio_externo:src.cementerio_externo||d.cementerio||"",sector_externo:src.sector_externo||d.sector||"",pabellon_externo:src.pabellon_externo||d.pabellon||"",galeria_externa:src.galeria_externa||d.galeria||"",lugar_inh:src.lugar_inh||d.lugar_inh||"",lugar_no:src.lugar_no||d.lugar_no||"",fila_externa:src.fila_externa||d.fila||"",empleado:src.empleado||"Sin asignar",personal:src.personal||d.Personal||"",estado:src.estado,source:src};}
function render(){
 const search=root.querySelector("#lcSearch").value.trim().toLowerCase(), status=root.querySelector("#lcStatus").value, employee=root.querySelector("#lcEmployee").value;
 viewRows=activeView==="coverage"?sourceRows.map(sourceRecord):rows;
 const filtered=viewRows.filter(r=>(!status||(status==="casos_azules"?isBlueCase(r):displayStatus(r)===status))&&(!employee||employeeName(r)===employee)&&(!search||[r.nombre_externo,r.licencia,r.protocolo,locationText(r),employeeName(r),r.observacion,r.colores_detectados].join(" ").toLowerCase().includes(search)));
 const counts={total:coverage.total||0,pendiente:0,confirmada:coverage.confirmadas||0,parcial:coverage.parciales||0,discrepancia:coverage.discrepancias||0};counts.pendiente=coverage.pendientesValidacion||0;
 root.querySelector("#lcStats").innerHTML=[["Base completa",coverage.total||0],["Con coincidencia",coverage.marcadas||0],["Sin revisión documentada",coverage.sinRevisar||0],["Confirmadas",coverage.confirmadas||0],["Discrepancias",coverage.discrepancias||0]].map(x=>'<article class="lc-card"><strong>'+Number(x[1]).toLocaleString("es-CO")+'</strong><span>'+x[0]+'</span></article>').join("");
 const totalExcel=coverage.total||0, marcados=coverage.marcadas||0, sinMarca=coverage.sinMarca||0;
 const blueRows=rows.filter(isBlueCase);
 const matchedByEmployee={};
 Object.entries(coverage.porEmpleado||{}).forEach(([raw,count])=>{const canonical=norm(raw)==="gelen"?"Helen":raw;matchedByEmployee[canonical]=(matchedByEmployee[canonical]||0)+Number(count||0);});
 const employeeNames=[...new Set([...Object.keys(matchedByEmployee),...blueRows.map(employeeName)].filter(n=>n&&n!=="Sin asignar"))].sort((a,b)=>a.localeCompare(b,"es"));
 const employeeCounts=employeeNames.map(name=>{const matched=matchedByEmployee[name]||0,blue=blueRows.filter(r=>employeeName(r)===name).length;return {name,total:matched+blue,blue,matched};});
 const blueTotal=blueRows.length;
 const pct=totalExcel?marcados/totalExcel*100:0;
 root.querySelector("#lcTeamView").innerHTML='<div class="lc-worknums"><div><strong>'+sourceRows.length.toLocaleString("es-CO")+'</strong><span>Filas de la base analizadas</span></div><div><strong>'+blueTotal.toLocaleString("es-CO")+'</strong><span>Casos identificados en azul</span></div><div><strong>'+sourceRows.filter(r=>r.marca_coincidencia===true&&!isBlueCase(r)).length.toLocaleString("es-CO")+'</strong><span>Con marca distinta de azul</span></div></div><div class="lc-muted" style="margin-top:12px">El rendimiento individual solo se atribuye cuando el Excel identifica a la auxiliar. Los registros sin responsable quedan separados como “Sin asignar”.</div><div class="lc-tablewrap"><table class="lc-table"><thead><tr><th>Auxiliar</th><th>Registros asignados</th><th>Coincidencias</th><th>Casos azules</th></tr></thead><tbody>'+(employeeCounts.length?employeeCounts.map(e=>'<tr><td><b>'+esc(e.name)+'</b></td><td>'+e.total.toLocaleString("es-CO")+'</td><td>'+e.matched.toLocaleString("es-CO")+'</td><td><b>'+e.blue.toLocaleString("es-CO")+'</b></td></tr>').join(""):'<tr><td colspan="4" class="lc-empty">No hay auxiliares identificables en la base importada.</td></tr>')+'</tbody></table></div>';
 root.querySelector("#lcCoverageView").innerHTML='<div class="lc-workhead"><div><b>Control de cobertura documental</b><div class="lc-muted">La ausencia de color no demuestra que una fila no se haya consultado.</div></div><div class="lc-worktotal"><strong>'+marcados.toLocaleString("es-CO")+' / '+totalExcel.toLocaleString("es-CO")+'</strong><span>Con coincidencia marcada</span></div></div><div class="lc-progress"><span style="width:'+Math.min(100,pct)+'%"></span></div><div class="lc-worknums"><div><strong>'+ (coverage.sinRevisar||0).toLocaleString("es-CO")+'</strong><span>Sin revisión documentada</span></div><div><strong>'+ (coverage.revisadasSinCoincidencia||0).toLocaleString("es-CO")+'</strong><span>Revisadas sin coincidencia</span></div><div><strong>'+ (coverage.pendientesValidacion||0).toLocaleString("es-CO")+'</strong><span>Coincidencias por validar</span></div><div><strong>'+ (coverage.confirmadas||0).toLocaleString("es-CO")+'</strong><span>Confirmadas</span></div><div><strong>'+ (coverage.parciales||0).toLocaleString("es-CO")+'</strong><span>Parciales</span></div><div><strong>'+ (coverage.discrepancias||0).toLocaleString("es-CO")+'</strong><span>Discrepancias</span></div></div><p class="lc-muted">'+sinMarca.toLocaleString("es-CO")+' filas sin marca en los archivos iniciales · '+(coverage.conVariantes||0)+' filas con diferencias entre los cinco archivos fuente.</p><div class="lc-actions"><button class="lc-btn" id="lcSnapshot">Registrar corte semanal</button></div><div class="lc-muted" style="margin-top:12px"><b>Histórico de cortes</b></div><div class="lc-cuts">'+(cuts.length?cuts.map(c=>'<div class="lc-cut"><b>'+esc(c.etiqueta)+'</b><span>'+new Date(c.fecha_corte).toLocaleString("es-CO")+'</span><strong>'+Number(c.coincidencias_marcadas).toLocaleString("es-CO")+' coincidencias</strong><small>'+Number(c.total_excel).toLocaleString("es-CO")+' filas · '+esc(c.creado_por)+'</small></div>').join(""):'<p class="lc-muted">Todavía no hay cortes históricos. Registra el primero al cerrar la próxima reunión.</p>')+'</div>';
 const snapshotBtn=root.querySelector("#lcSnapshot"); if(snapshotBtn) snapshotBtn.addEventListener("click",createSnapshot);
 root.querySelector("#lcEmployee").innerHTML='<option value="">Todos los empleados</option>'+[...new Set(viewRows.map(employeeName))].sort().map(e=>'<option '+(employee===e?'selected':'')+' value="'+esc(e)+'">'+esc(e)+'</option>').join("");
 root.querySelector("#lcTableBody").innerHTML=filtered.length?filtered.map(r=>'<tr class="lc-row '+(selected===r.id?'active':'')+'" data-id="'+esc(r.id)+'"><td><b>'+esc(r.nombre_externo||"Sin nombre")+'</b><div class="lc-muted">'+esc(r.licencia||r.protocolo||"")+'</div></td><td>'+esc(locationText(r))+'</td><td>'+esc(employeeName(r))+'</td><td>'+(isBlueCase(r)?'<span class="lc-badge" style="background:#dbeafe;color:#1d4ed8">Azul · sin coincidencia</span>':badge(displayStatus(r)))+'</td></tr>').join(""):'<tr><td colspan="4" class="lc-empty">No hay registros para estos filtros.</td></tr>';
 root.querySelectorAll(".lc-row").forEach(el=>el.addEventListener("click",()=>{selected=el.dataset.id;render();renderDetail();}));
 root.querySelector("#lcLots").textContent=lots.length+" importación(es) · "+filtered.length+" resultado(s)";
 if(!selected||!viewRows.some(r=>r.id===selected))selected=filtered[0]?.id||null;
 renderDetail();
}
function renderDetail(){
 const panel=root.querySelector("#lcDetail"),r=viewRows.find(x=>x.id===selected);
 if(!r){panel.innerHTML='<div class="lc-empty">Selecciona un registro para consultar sus datos.</div>';return;}
 const candidates=matchInventory(r);
 const candidate=candidates[0];
 const source=r.source||sourceFor(r);
 const currentStatus=source?.estado_revision || r.estado || "pendiente";
 const personNames=candidate?.people?.map(p=>p.nombre_completo+(p.es_nn?" (N.N.)":"")).join(", ")||"Sin fallecidos en la bóveda candidata";
 panel.innerHTML='<h3>Detalle de conciliación</h3><div class="lc-muted">Revisó: '+esc(employeeName(r))+' · Personal en Excel: '+esc(r.personal||"—")+' · Archivo: '+esc(r.archivo_origen||"—")+' · Hoja: '+esc(r.hoja_origen||"—")+' · Fila: '+esc(r.fila_origen||"—")+'</div><div class="lc-compare" style="margin-top:12px"><section class="lc-source"><b>DATOS DEL EXCEL</b>'+[['Fallecido',r.nombre_externo],['Ubicación',locationText(r)],['Licencia',r.licencia],['Protocolo',r.protocolo]].map(x=>'<div class="lc-kv"><span>'+x[0]+'</span>'+esc(x[1]||"—")+'</div>').join("")+'</section><section class="lc-source"><b>POSIBLE REGISTRO LAPIS</b>'+[['Bóveda',candidate?.serial],['Ubicación',[candidate?.pabellon,candidate?.galeria,candidate?.fila].filter(Boolean).join(" · ")],['Fallecidos',personNames]].map(x=>'<div class="lc-kv"><span>'+x[0]+'</span>'+esc(x[1]||"Sin correspondencia automática")+'</div>').join("")+'</section></div><div class="lc-kv"><span>Color detectado en Excel</span>'+esc(r.colores_detectados||"Sin dato de color")+'</div><div class="lc-kv"><span>Clasificación visual</span>'+(isBlueCase(r)?"Azul · sin coincidencia":"No identificado como azul")+'</div><div class="lc-help">La ubicación coincidente es solo un indicio (pabellón, galería y fila). No confirma identidad ni cantidad de fallecidos. Verifica la lápida y los datos originales antes de clasificar el caso.</div><label class="lc-muted" for="lcObservation">Observación del revisor</label><textarea id="lcObservation" class="lc-textarea">'+esc(r.observacion||"")+'</textarea><div class="lc-actions"><select id="lcNewStatus" class="lc-select" style="max-width:180px">'+[['sin_revisar','Sin revisar'],['revisada_sin_coincidencia','Revisada sin coincidencia'],['pendiente_validacion','Por validar'],['confirmada','Confirmada'],['parcial','Parcial'],['discrepancia','Discrepancia']].map(x=>'<option value="'+x[0]+'" '+(currentStatus===x[0]?'selected':'')+'>'+x[1]+'</option>').join("")+'</select><button class="lc-btn" id="lcSaveStatus">Guardar revisión</button></div><p class="lc-muted">Origen: '+esc(r.lote_id)+' · '+esc(r.celdas_marcadas||"Marca de coincidencia")+'</p>';
 panel.querySelector("#lcSaveStatus").addEventListener("click",async()=>{
  const btn=panel.querySelector("#lcSaveStatus");btn.disabled=true;
  try{const nextStatus=panel.querySelector("#lcNewStatus").value;const payload={mode:"coincidencias",id:r.id,estado_revision:nextStatus,observacion:panel.querySelector("#lcObservation").value};const res=await fetch("/api/vaults?mode=coincidencias",{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await res.json();if(!res.ok)throw new Error(data.error||"No se pudo guardar.");await load();selected=r.id;}
  catch(e){alert(e.message);}finally{btn.disabled=false;}
 });
}
function mount(){
 if(root)return root;
 const style=document.createElement("style");style.textContent=styles;document.head.appendChild(style);
 root=document.createElement("div");root.id="lapisCoincidencias";
 root.innerHTML='<div class="lc-wrap"><header class="lc-head"><div><h2>Coincidencias</h2><p class="lc-muted">Conciliación documental entre archivos externos y registros de LAPIS.</p></div><div class="lc-actions"><button class="lc-btn alt" id="lcBack">← Panel principal</button><button class="lc-btn alt" id="lcImportBaseToggle">Cargar base completa (3.365)</button><button class="lc-btn alt" id="lcBlueImportToggle">Importar casos azules</button><button class="lc-btn" id="lcImportToggle">Importar consolidado de coincidencias</button></div></header><section id="lcBasePanel" class="lc-panel" hidden><b>Cargar base maestra de cobertura</b><p class="lc-muted">Selecciona Consolidado_Maestro_Cobertura_LAPIS_3365.xlsx. Incluye las 3.365 filas, las 800 marcas y las diferencias preservadas entre archivos.</p><div class="lc-import"><input id="lcBaseFile" type="file" accept=".xlsx" class="lc-input" style="max-width:430px"><button class="lc-btn" id="lcDoBaseImport">Cargar base completa</button></div><p id="lcBaseMessage" class="lc-muted"></p></section><section id="lcBlueImportPanel" class="lc-panel" hidden><b>Importar casos azules de auxiliares</b><p class="lc-muted">Carga el archivo normalizado Casos_azules_491_para_LAPIS.xlsx. Los registros se guardan como ausencia de coincidencia y nunca como coincidencias positivas.</p><div class="lc-import"><input id="lcBlueFile" type="file" accept=".xlsx" class="lc-input" style="max-width:390px"><button class="lc-btn" id="lcDoBlueImport">Importar casos azules</button></div><p id="lcBlueMessage" class="lc-muted"></p></section><section id="lcImportPanel" class="lc-panel" hidden><b>Importar consolidado de los cinco empleados</b><p class="lc-muted">Selecciona el archivo Consolidado_Coincidencias_LAPIS_5_empleados.xlsx. Se leerá la hoja “Coincidencias marcadas”; no se modifican bóvedas ni fallecidos oficiales.</p><div class="lc-help">La importación conserva empleado revisor, personal consignado, archivo, hoja, fila, celdas marcadas y las 42 columnas originales. El color solo indica que se encontró una coincidencia; no es una categoría.</div><div class="lc-import"><input id="lcFile" type="file" accept=".xlsx,.xls" class="lc-input" style="max-width:390px"><button class="lc-btn" id="lcDoImport">Importar registros</button></div><p id="lcImportMessage" class="lc-muted"></p></section><section id="lcStats" class="lc-cards"></section><section id="lcWorkload" class="lc-panel lc-workload"><div class="lc-actions"><button class="lc-btn" id="lcTeamTab">Rendimiento del equipo</button><button class="lc-btn alt" id="lcCoverageTab">Control de cobertura</button></div><div id="lcTeamView" style="margin-top:14px"></div><div id="lcCoverageView" style="margin-top:14px;display:none"></div></section><div class="lc-grid"><section class="lc-panel"><div class="lc-filters"><input id="lcSearch" class="lc-input" placeholder="Buscar fallecido, licencia, protocolo o ubicación"><select id="lcEmployee" class="lc-select"><option value="">Todos los empleados</option></select><select id="lcStatus" class="lc-select"><option value="">Todos los estados</option><option value="confirmada">Confirmadas</option><option value="parcial">Parciales</option><option value="discrepancia">Discrepancias</option><option value="sin_revisar">Sin revisar</option><option value="revisada_sin_coincidencia">Revisadas sin coincidencia</option><option value="pendiente_validacion">Por validar</option><option value="casos_azules">Casos azules · sin coincidencia</option></select></div><div id="lcLots" class="lc-muted" style="margin-bottom:10px"></div><div class="lc-tablewrap"><table class="lc-table"><thead><tr><th>Fallecido / identificador</th><th>Ubicación Excel</th><th>Empleado</th><th>Estado</th></tr></thead><tbody id="lcTableBody"></tbody></table></div></section><aside class="lc-panel lc-detail" id="lcDetail"><div class="lc-empty">Selecciona un registro para consultar sus datos.</div></aside></div></div>';
 document.body.appendChild(root);
 root.querySelector("#lcBack").addEventListener("click",()=>{root.style.display="none";document.body.classList.add("overflow-hidden");const dash=document.getElementById("lapisDashboard");if(dash)dash.style.display="block";});
 root.querySelector("#lcBlueImportToggle").addEventListener("click",()=>{root.querySelector("#lcBlueImportPanel").hidden=!root.querySelector("#lcBlueImportPanel").hidden;});
 root.querySelector("#lcDoBlueImport").addEventListener("click",importBlueCases);
 root.querySelector("#lcImportToggle").addEventListener("click",()=>{root.querySelector("#lcImportPanel").hidden=!root.querySelector("#lcImportPanel").hidden;});
 root.querySelector("#lcImportBaseToggle").addEventListener("click",()=>{root.querySelector("#lcBasePanel").hidden=!root.querySelector("#lcBasePanel").hidden;});
 root.querySelector("#lcDoBaseImport").addEventListener("click",importBaseWorkbook);
 root.querySelector("#lcTeamTab").addEventListener("click",()=>{activeView="team";root.querySelector("#lcTeamView").style.display="block";root.querySelector("#lcCoverageView").style.display="none";root.querySelector("#lcTeamTab").classList.remove("alt");root.querySelector("#lcCoverageTab").classList.add("alt");selected=null;render();});
 root.querySelector("#lcCoverageTab").addEventListener("click",()=>{activeView="coverage";root.querySelector("#lcTeamView").style.display="none";root.querySelector("#lcCoverageView").style.display="block";root.querySelector("#lcCoverageTab").classList.remove("alt");root.querySelector("#lcTeamTab").classList.add("alt");selected=null;render();});
 root.querySelector("#lcSearch").addEventListener("input",()=>{selected=null;render();});
 root.querySelector("#lcStatus").addEventListener("change",()=>{selected=null;render();});
 root.querySelector("#lcEmployee").addEventListener("change",()=>{selected=null;render();});
 root.querySelector("#lcDoImport").addEventListener("click",importWorkbook);
 return root;
}
async function createSnapshot(){
 const label="Corte semanal · "+new Date().toLocaleDateString("es-CO");
 if(!confirm("¿Registrar el corte de seguimiento con las cifras actuales? Este registro quedará en el histórico y no se sobrescribirá."))return;
 try{const res=await fetch("/api/vaults?mode=coincidencias",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"coincidencias",action:"snapshot",etiqueta:label})});const data=await res.json();if(!res.ok)throw new Error(data.error||"No se pudo registrar el corte.");await load();alert("Corte semanal guardado correctamente.");}catch(e){alert(e.message);}
}
async function importBaseWorkbook(){
 const file=root.querySelector("#lcBaseFile").files[0],msg=root.querySelector("#lcBaseMessage"),btn=root.querySelector("#lcDoBaseImport");
 if(!file){msg.textContent="Selecciona el consolidado maestro de 3.365 filas.";return;}
 if(!window.XLSX){msg.textContent="No se cargó el lector Excel. Recarga la página.";return;}
 btn.disabled=true;
 try{
  msg.textContent="Leyendo y validando las 3.365 filas...";
  const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
  const sheetNames=wb.SheetNames||[];
  const candidates=sheetNames.map(name=>{
   const sheet=wb.Sheets[name];
   const data=XLSX.utils.sheet_to_json(sheet,{defval:"",raw:false});
   const marked=data.filter(r=>String(r.marca_coincidencia).toLowerCase()==="true").length;
   return {name,sheet,data,marked};
  }).filter(x=>x.data.length===3365 && x.marked===800);
  const preferred=wb.Sheets["Base completa"];
  let chosen=preferred?{name:"Base completa",sheet:preferred,data:XLSX.utils.sheet_to_json(preferred,{defval:"",raw:false})}:null;
  if(!chosen || chosen.data.length!==3365 || chosen.data.filter(r=>String(r.marca_coincidencia).toLowerCase()==="true").length!==800)
   chosen=candidates[0]||null;
  if(!chosen)throw new Error("No encontré una hoja con 3.365 filas y 800 coincidencias marcadas. Hojas detectadas: "+(sheetNames.join(", ")||"ninguna")+". Verifica que sea el consolidado maestro correcto.");
  const sheet=chosen.sheet,data=chosen.data;
  msg.textContent='Validando hoja "'+chosen.name+'" (3.365 filas)...';
  const expectedMarked=data.filter(r=>String(r.marca_coincidencia).toLowerCase()==="true").length;
  if(expectedMarked!==800)throw new Error("Se esperaban 800 marcas iniciales y se encontraron "+expectedMarked+". No se importó nada.");
  const metadata=new Set(["fila_excel","marca_coincidencia","empleado_coincidencia","celdas_marcadas","colores_detectados","numero_celdas_marcadas","diferencias_entre_archivos","variantes_fuente_json"]);
  const rows=data.map(r=>{const original={};Object.keys(r).forEach(k=>{if(!metadata.has(k))original[k]=r[k];});let variants={};try{variants=JSON.parse(r.variantes_fuente_json||"{}");}catch(_){}return {fila_excel:Number(r.fila_excel),datos_origen:original,variantes_fuente:variants,tiene_variantes:String(r.diferencias_entre_archivos).toLowerCase()==="true",marca_coincidencia:String(r.marca_coincidencia).toLowerCase()==="true",empleado_coincidencia:r.empleado_coincidencia||"",celdas_marcadas:r.celdas_marcadas||"",colores_detectados:r.colores_detectados||"",numero_celdas_marcadas:r.numero_celdas_marcadas||0};});
  const digest=await crypto.subtle.digest("SHA-256",await file.arrayBuffer()),hash=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
  for(let start=0;start<rows.length;start+=200){
   msg.textContent="Guardando filas "+Math.min(start+200,rows.length).toLocaleString("es-CO")+" de 3.365...";
   const res=await fetch("/api/vaults?mode=coincidencias",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"coincidencias",action:"import_base",nombre_archivo:file.name,huella_archivo:hash,total_registros:rows.length,inicio:start,registros:rows.slice(start,start+200)})});
   const out=await res.json();if(!res.ok)throw new Error(out.error||"Falló la carga desde la fila "+(start+1)+".");
  }
  await load();msg.textContent="Base completa cargada: 3.365 filas, 800 coincidencias y diferencias entre archivos preservadas.";
 }catch(e){msg.textContent=e.message;console.error("[LAPIS cobertura]",e);}finally{btn.disabled=false;}
}
async function importBlueCases(){
 const file=root.querySelector("#lcBlueFile").files[0],msg=root.querySelector("#lcBlueMessage"),btn=root.querySelector("#lcDoBlueImport");
 if(!file){msg.textContent="Selecciona el archivo normalizado de casos azules.";return;}
 if(!window.XLSX){msg.textContent="No se cargó el lector Excel. Recarga la página.";return;}
 btn.disabled=true;
 try{
  const buf=await file.arrayBuffer(),wb=XLSX.read(buf,{type:"array"});
  const sheet=wb.Sheets["Casos azules"];if(!sheet)throw new Error('No existe la hoja "Casos azules".');
  const data=XLSX.utils.sheet_to_json(sheet,{defval:"",raw:false});
  if(data.length!==491)throw new Error("Se esperaban exactamente 491 casos azules; se encontraron "+data.length+". No se importó nada.");
  const records=data.map(r=>({empleado:String(r["Archivo"]||"").trim(),personal:String(r["Personal"]||"").trim(),
   fila_origen:Number(r["Fila Excel"]),licencia:r["Licencia"],protocolo:r["Protocolo"],nombre:r["Nombre"],
   cementerio:r["Cementerio"],sector:r["Sector"],pabellon:r["Pabellón"],galeria:r["Galería"],
   lugar_inh:r["Lugar inh"],lugar_no:r["Lugar no"],fila:r["Fila"],observacion:String(r["Observación"]||""),
   colores_detectados:"AZUL · sin coincidencia",archivo_origen:String(r["Archivo"]||"")}));
  const allowed=["Vanessa","Valery","Helen"];
  if(records.some(r=>!allowed.includes(r.empleado)||!Number.isInteger(r.fila_origen)||r.fila_origen<2||!r.nombre))
   throw new Error("Hay filas sin auxiliar, fila Excel o nombre. No se importó nada.");
  const digest=await crypto.subtle.digest("SHA-256",buf),hash=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
  const response=await fetch("/api/vaults?mode=coincidencias",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"coincidencias",action:"import_blue_cases",nombre_archivo:file.name,huella_archivo:hash,registros:records})});
  const result=await response.json();if(!response.ok)throw new Error(result.error||"No se pudieron importar los casos azules.");
  msg.textContent=result.ya_importado?"Este archivo ya estaba importado: se verificaron "+result.importados+" casos azules. No se duplicaron.":"Importación completada: "+result.importados+" casos azules. Se conservaron separados de las coincidencias positivas.";
  await load();
 }catch(e){msg.textContent=e.message;console.error("[LAPIS casos azules]",e);}finally{btn.disabled=false;}
}
async function importWorkbook(){
 const file=root.querySelector("#lcFile").files[0],msg=root.querySelector("#lcImportMessage"),btn=root.querySelector("#lcDoImport");
 if(!file){msg.textContent="Selecciona el consolidado Excel.";return;}
 if(!window.XLSX){msg.textContent="No se cargó el lector Excel. Recarga la página.";return;}
 btn.disabled=true;msg.textContent="Leyendo y validando el consolidado...";
 try{
  const buf=await file.arrayBuffer(),wb=XLSX.read(buf,{type:"array",cellDates:true});
  const sheet=wb.Sheets["Coincidencias marcadas"];if(!sheet)throw new Error('No existe la hoja "Coincidencias marcadas". Usa el consolidado generado para LAPIS.');
  const data=XLSX.utils.sheet_to_json(sheet,{defval:"",raw:false});
  if(!data.length)throw new Error("La hoja no contiene registros.");
  const records=data.map(r=>({
   empleado:String(r["Empleado"]||"").trim(),
   personal:r["Personal"], archivo_origen:r["Archivo_origen"], hoja_origen:r["Hoja_origen"],
   fila_origen:r["Fila_origen"], celdas_marcadas:r["Celdas_marcadas"],
   colores_detectados:r["Colores_detectados"], numero_celdas_marcadas:r["Numero_celdas_marcadas"],
   fecha_inh:r["fecha_inh"], licencia:r["licencia"], protocolo:r["protocolo"],
   nombre:r["nombre"], adulto_parvulo:r["Adulto/Parvulo"], cementerio:r["cementerio"],
   sector:r["sector"], pabellon:r["pabellon"], galeria:r["galeria"],
   lugar_inh:r["lugar_inh"], lugar_no:r["lugar_no"], fila:r["fila"], datos_origen:r
  }));
  const fingerprint=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
  const hash=[...new Uint8Array(fingerprint)].map(b=>b.toString(16).padStart(2,"0")).join("");
  const employees=[...new Set(records.map(r=>r.empleado).filter(Boolean))];
  if(records.length!==800)throw new Error("El consolidado esperado contiene 800 filas marcadas; este archivo contiene "+records.length+". No se importó nada.");
  if(employees.length!==5)throw new Error("Se esperaban cinco empleados revisores; encontrados: "+employees.join(", "));
  if(records.some(r=>!r.empleado||!r.fila_origen||!r.celdas_marcadas))throw new Error("Hay filas sin empleado, fila o evidencia de celdas marcadas. No se importó nada.");
  const response=await fetch("/api/vaults?mode=coincidencias",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"coincidencias",empleado:"Consolidado: "+employees.join(", "),nombre_archivo:file.name,huella_archivo:hash,registros:records})});
  const result=await response.json();if(!response.ok)throw new Error(result.error||"Error importando.");
  msg.textContent="Importación completada: "+result.importados+" registros. Lote "+result.lote_id;
  await load();
 }catch(e){msg.textContent=e.message;}
 finally{btn.disabled=false;}
}
window.LAPISCoincidencias={open:async()=>{mount();root.style.display="block";document.body.classList.remove("overflow-hidden");let inventoryMessage="";try{await loadInventory();}catch(e){inventoryMessage=e.message;console.error("[LAPIS Coincidencias] Inventario:",e);}try{await load();}catch(e){const message=e.message || "No fue posible cargar Coincidencias.";root.querySelector("#lcTableBody").innerHTML='<tr><td colspan="4" class="lc-empty">'+esc(message)+'</td></tr>';root.querySelector("#lcLots").textContent=inventoryMessage ? "Inventario: "+inventoryMessage : "El inventario oficial no está disponible.";}}};
document.addEventListener("lapis:logout",()=>{if(root)root.style.display="none";});
})();