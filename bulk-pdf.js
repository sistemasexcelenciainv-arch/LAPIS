(function(){
"use strict";
let modal=null, cemeteries=[], locations=[], busy=false;
const $=s=>modal.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const n=v=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null;
const cmp=(a,b)=>Number(a||0)-Number(b||0);
const isNN=p=>p?.es_nn===true||/^N\.?\s*N\.?$/i.test(String(p?.nombre_completo||"").trim());
const css="#lapisBulkPdf{position:fixed;inset:0;z-index:980000;overflow:auto;background:rgba(15,23,42,.58);backdrop-filter:blur(5px);padding:24px 14px;font-family:Inter,Arial,sans-serif;color:#172033}"+
"#lapisBulkPdf *{box-sizing:border-box}.lbp-dialog{width:min(760px,100%);margin:3vh auto;background:#fff;border:1px solid #e2e8f0;border-radius:22px;box-shadow:0 24px 80px rgba(15,23,42,.25);overflow:hidden}"+
".lbp-head{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:22px 24px;background:linear-gradient(120deg,#eff6ff,#f8fafc);border-bottom:1px solid #e5eaf2}.lbp-head h2{font-size:20px;margin:0;font-weight:850;color:#172b4d}.lbp-head p{margin:5px 0 0;color:#718096;font-size:12px}"+
".lbp-close{border:1px solid #dbe3ef;background:#fff;border-radius:10px;width:38px;height:38px;font-size:20px;cursor:pointer;color:#475569}.lbp-body{padding:22px 24px}.lbp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}"+
".lbp-field label{display:block;font-size:11px;font-weight:800;letter-spacing:.35px;color:#64748b;margin-bottom:7px;text-transform:uppercase}.lbp-field select{width:100%;padding:12px;border:1px solid #d8e1ed;border-radius:11px;background:#fff;color:#1e293b;font-size:13px;min-height:43px}.lbp-field select:disabled{background:#f1f5f9;color:#94a3b8}.lbp-wide{grid-column:1/-1}"+
".lbp-summary{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:18px;padding:15px 16px;border:1px solid #dbeafe;background:#f5f9ff;border-radius:14px}.lbp-summary strong{font-size:14px;color:#1e3a5f}.lbp-summary span{font-size:12px;color:#64748b}"+
".lbp-tree{margin-top:14px;padding:14px 16px;border:1px solid #e5eaf2;border-radius:13px;background:#fbfcfe;font-size:12px;line-height:1.8;color:#53627a}.lbp-tree b{color:#334155}.lbp-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:20px}.lbp-btn{border:1px solid #dbe3ef;background:#fff;color:#334155;border-radius:11px;padding:11px 15px;font-size:12px;font-weight:800;cursor:pointer}.lbp-btn.primary{background:linear-gradient(110deg,#2563eb,#4f46e5);border-color:#2563eb;color:#fff;box-shadow:0 6px 16px rgba(37,99,235,.2)}.lbp-btn:disabled{opacity:.55;cursor:wait}"+
".lbp-progress{display:none;margin-top:18px;padding:14px;border:1px solid #dbeafe;background:#f8fbff;border-radius:13px}.lbp-progress.show{display:block}.lbp-progress-top{display:flex;justify-content:space-between;gap:10px;font-size:12px;font-weight:750;color:#31517d;margin-bottom:9px}.lbp-track{height:9px;border-radius:99px;background:#e2e8f0;overflow:hidden}.lbp-fill{height:100%;width:0;background:linear-gradient(90deg,#2563eb,#0ea5e9);transition:width .2s}.lbp-message{margin-top:12px;font-size:12px;line-height:1.5;color:#64748b}@media(max-width:560px){.lbp-head,.lbp-body{padding:17px}.lbp-grid{grid-template-columns:1fr}.lbp-wide{grid-column:auto}.lbp-actions{flex-direction:column-reverse}.lbp-btn{width:100%}.lbp-summary{align-items:flex-start;flex-direction:column}}";
function create(){
 if(modal)return;
 const style=document.createElement("style");style.textContent=css;document.head.appendChild(style);
 modal=document.createElement("section");modal.id="lapisBulkPdf";modal.style.display="none";
 modal.innerHTML='<div class="lbp-dialog" role="dialog" aria-modal="true" aria-labelledby="lbpTitle">'+
 '<header class="lbp-head"><div><h2 id="lbpTitle">Descarga masiva de PDF</h2><p>Genera un ZIP con las fichas individuales, organizadas por pabellón, galería y fila.</p></div><button class="lbp-close" type="button" id="lbpClose" aria-label="Cerrar">×</button></header>'+
 '<div class="lbp-body"><div class="lbp-grid">'+
 '<div class="lbp-field lbp-wide"><label for="lbpCemetery">Cementerio</label><select id="lbpCemetery"></select></div>'+
 '<div class="lbp-field lbp-wide"><label for="lbpScope">Qué deseas descargar</label><select id="lbpScope"><option value="pavilion">Pabellón completo</option><option value="gallery">Galería completa</option><option value="row">Una fila específica</option></select></div>'+
 '<div class="lbp-field"><label for="lbpPavilion">Pabellón</label><select id="lbpPavilion" disabled><option value="">Selecciona...</option></select></div>'+
 '<div class="lbp-field" id="lbpGalleryWrap"><label for="lbpGallery">Galería</label><select id="lbpGallery" disabled><option value="">Selecciona...</option></select></div>'+
 '<div class="lbp-field lbp-wide" id="lbpRowWrap" style="display:none"><label for="lbpRow">Fila</label><select id="lbpRow" disabled><option value="">Selecciona...</option></select></div></div>'+
 '<div class="lbp-summary"><div><strong id="lbpCount">Selecciona una ubicación</strong><br><span id="lbpDetail">El sistema contará las bóvedas antes de generar los PDF.</span></div><strong id="lbpPhotoCount">—</strong></div>'+
 '<div class="lbp-tree" id="lbpTree"><b>Estructura del ZIP</b><br>Se mostrará aquí el orden de carpetas.</div>'+
 '<div class="lbp-progress" id="lbpProgress"><div class="lbp-progress-top"><span id="lbpStatus">Preparando...</span><span id="lbpPercent">0%</span></div><div class="lbp-track"><div class="lbp-fill" id="lbpFill"></div></div><div class="lbp-message" id="lbpMessage" aria-live="polite"></div></div>'+
 '<div class="lbp-actions"><button class="lbp-btn" type="button" id="lbpCancel">Cancelar</button><button class="lbp-btn primary" type="button" id="lbpGenerate" disabled>⇩ Generar descarga ZIP</button></div></div></div>';
 document.body.appendChild(modal);
 $("#lbpClose").addEventListener("click",close);$("#lbpCancel").addEventListener("click",close);
 $("#lbpCemetery").addEventListener("change",loadLocations);$("#lbpScope").addEventListener("change",updateScope);
 $("#lbpPavilion").addEventListener("change",updateScope);$("#lbpGallery").addEventListener("change",updateScope);
 $("#lbpRow").addEventListener("change",updateSummary);$("#lbpGenerate").addEventListener("click",generate);
}
function open(rows){
 create();cemeteries=Array.isArray(rows)?rows:[];
 $("#lbpCemetery").innerHTML=cemeteries.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.nombre)+'</option>').join("");
 $("#lbpCemetery").disabled=!cemeteries.length;modal.style.display="block";document.body.style.overflow="hidden";resetProgress();
 if(cemeteries.length)loadLocations();else{$("#lbpCount").textContent="No hay cementerios disponibles";$("#lbpGenerate").disabled=true;}
}
function close(){if(busy)return;if(modal)modal.style.display="none";document.body.style.overflow="";}
function resetProgress(){$("#lbpProgress").classList.remove("show");$("#lbpFill").style.width="0%";$("#lbpPercent").textContent="0%";$("#lbpStatus").textContent="Preparando...";$("#lbpMessage").textContent="";}
async function loadLocations(){
 $("#lbpGenerate").disabled=true;$("#lbpPavilion").disabled=true;$("#lbpGallery").disabled=true;$("#lbpRow").disabled=true;
 $("#lbpCount").textContent="Consultando ubicaciones...";locations=[];const cid=n($("#lbpCemetery").value);if(!cid)return;
 try{
  const r=await fetch("/api/vaults?mode=bulk-pdf-data&scope=locations&cementerio_id="+cid,{credentials:"same-origin",cache:"no-store"});
  const d=await r.json().catch(()=>({}));if(!r.ok||!d.authenticated)throw new Error(d.error||"No fue posible consultar ubicaciones.");
  locations=d.ubicaciones||[];const ps=[...new Set(locations.map(v=>Number(v.pabellon)).filter(n))].sort(cmp);
  $("#lbpPavilion").innerHTML='<option value="">Selecciona pabellón</option>'+ps.map(v=>'<option value="'+v+'">Pabellón '+v+'</option>').join("");
  $("#lbpPavilion").disabled=!ps.length;$("#lbpGallery").innerHTML='<option value="">Selecciona galería</option>';$("#lbpRow").innerHTML='<option value="">Selecciona fila</option>';updateScope();
 }catch(e){$("#lbpCount").textContent="No fue posible cargar ubicaciones";$("#lbpDetail").textContent=e.message;}
}
function updateScope(){
 const scope=$("#lbpScope").value,p=n($("#lbpPavilion").value);
 const gs=[...new Set(locations.filter(v=>Number(v.pabellon)===p).map(v=>Number(v.galeria)).filter(n))].sort(cmp);
 const oldG=$("#lbpGallery").value;$("#lbpGallery").innerHTML='<option value="">Selecciona galería</option>'+gs.map(v=>'<option value="'+v+'">Galería '+v+'</option>').join("");
 if(gs.includes(Number(oldG)))$("#lbpGallery").value=oldG;
 const g=n($("#lbpGallery").value),rs=[...new Set(locations.filter(v=>Number(v.pabellon)===p&&Number(v.galeria)===g).map(v=>Number(v.fila)).filter(n))].sort(cmp);
 const oldR=$("#lbpRow").value;$("#lbpRow").innerHTML='<option value="">Selecciona fila</option>'+rs.map(v=>'<option value="'+v+'">Fila '+v+'</option>').join("");
 if(rs.includes(Number(oldR)))$("#lbpRow").value=oldR;
 $("#lbpGalleryWrap").style.display=scope==="pavilion"?"none":"";
 $("#lbpRowWrap").style.display=scope==="row"?"":"none";
 $("#lbpGallery").disabled=!p||scope==="pavilion";$("#lbpRow").disabled=!p||!g||scope!=="row";updateSummary();
}
function selected(){
 const s=$("#lbpScope").value,p=n($("#lbpPavilion").value),g=n($("#lbpGallery").value),r=n($("#lbpRow").value);
 if(!p)return [];
 return locations.filter(v=>Number(v.pabellon)===p&&(s==="pavilion"||Number(v.galeria)===g)&&(s!=="row"||Number(v.fila)===r));
}
function updateSummary(){
 const s=$("#lbpScope").value,p=n($("#lbpPavilion").value),g=n($("#lbpGallery").value),r=n($("#lbpRow").value);
 const valid=!!p&&(s==="pavilion"||!!g)&&(s!=="row"||!!r),rows=valid?selected():[];
 $("#lbpCount").textContent=valid?rows.length.toLocaleString("es-CO")+" bóveda(s) encontradas":"Completa la selección";
 $("#lbpDetail").textContent=!valid?"Selecciona el pabellón y el nivel de detalle.":s==="pavilion"?"Pabellón "+p+" · Todas sus galerías y filas":s==="gallery"?"Pabellón "+p+" · Galería "+g+" · Todas sus filas":"Pabellón "+p+" · Galería "+g+" · Fila "+r;
 $("#lbpPhotoCount").textContent=valid?[...new Set(rows.map(v=>v.galeria+"/"+v.fila))].length+" fila(s)":"—";
 $("#lbpGenerate").disabled=busy||!valid||!rows.length;
 if(valid){const gal=s==="pavilion"?"GALERIA N":"GALERIA "+g,fil=s==="row"?"FILA "+r:"FILA N";$("#lbpTree").innerHTML="<b>Estructura del ZIP</b><br>PABELLON "+p+" / "+gal+" / "+fil+" / <b>PDFS INDIVIDUALES POR BOVEDA</b><br>Un PDF independiente por bóveda, ordenado numéricamente.";}
}
async function fetchRecords(){
 const s=$("#lbpScope").value,params=new URLSearchParams({cementerio_id:$("#lbpCemetery").value,pabellon:$("#lbpPavilion").value});
 if(s!=="pavilion")params.set("galeria",$("#lbpGallery").value);if(s==="row")params.set("fila",$("#lbpRow").value);
 const r=await fetch("/api/vaults?mode=bulk-pdf-data&scope=records&"+params.toString(),{credentials:"same-origin",cache:"no-store"}),d=await r.json().catch(()=>({}));
 if(!r.ok||!d.authenticated)throw new Error(d.error||"No fue posible consultar las bóvedas.");return d;
}
async function getPhoto(id){
 const r=await fetch("/api/vault-photo?id="+encodeURIComponent(id),{credentials:"same-origin",cache:"no-store"});
 if(!r.ok)throw new Error("No fue posible recuperar la fotografía "+id+" desde R2.");
 const blob=await r.blob(),url=URL.createObjectURL(blob);
 try{const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(new Error("No se pudo procesar la fotografía."));el.src=url;});
  const c=document.createElement("canvas");c.width=img.naturalWidth||img.width;c.height=img.naturalHeight||img.height;
  const ctx=c.getContext("2d");if(!ctx)throw new Error("No fue posible procesar la imagen.");ctx.drawImage(img,0,0);
  return{data:c.toDataURL("image/jpeg",.88),width:c.width,height:c.height};
 }finally{URL.revokeObjectURL(url);}
}
function makePdf(vault,people,lapida,general){
 const {jsPDF}=window.jspdf,pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"}),W=210,M=15,C=W-2*M;
 const serial=vault.serial||"SEP-"+vault.id,loc="Pabellón "+vault.pabellon+" · Galería "+vault.galeria+" · Fila "+vault.fila;
function head(t){pdf.setFillColor(15,23,42);pdf.rect(0,0,W,27,"F");pdf.setTextColor(255,255,255);pdf.setFont("helvetica","bold");pdf.setFontSize(14);pdf.text(t,M,12);pdf.setFont("helvetica","normal");pdf.setFontSize(9);pdf.text(serial,M,20);}
 function para(t,x,y,size){pdf.setFontSize(size||9);const lines=pdf.splitTextToSize(String(t||""),C);pdf.text(lines,x,y);return y+lines.length*((size||9)*.45)+3;}
 function image(im,y,h){if(!im)return;const ratio=Math.min(C/im.width,h/im.height),w=im.width*ratio,hh=im.height*ratio;pdf.addImage(im.data,"JPEG",(W-w)/2,y,w,hh);}
 function foot(){pdf.setDrawColor(220,226,235);pdf.line(M,285,W-M,285);pdf.setFont("helvetica","normal");pdf.setFontSize(8);pdf.setTextColor(100,116,139);pdf.text("LAPIS - Sistema de inventario funerario",M,291);}
 head("FICHA INDIVIDUAL DE BOVEDA");let y=38;pdf.setTextColor(30,41,59);pdf.setFont("helvetica","bold");pdf.setFontSize(10);pdf.text("UBICACION FISICA",M,y);y+=7;pdf.setFont("helvetica","normal");y=para(loc,M,y,10);
 pdf.setFont("helvetica","bold");pdf.text("Estado:",M,y);pdf.setFont("helvetica","normal");pdf.text(String(vault.estado||"No registrado"),M+18,y);y+=8;
 pdf.setFont("helvetica","bold");pdf.text("Codigo original:",M,y);pdf.setFont("helvetica","normal");y=para(vault.codigo_original||"No registrado",M+31,y);
 pdf.setFont("helvetica","bold");pdf.text("Codigo de inventario:",M,y);pdf.setFont("helvetica","normal");y=para(vault.codigo_inventario||"Sin codigo",M+43,y);
 y+=5;pdf.setFont("helvetica","bold");pdf.setFontSize(11);pdf.text("FOTOGRAFIA DE LA LAPIDA",M,y);y+=6;pdf.setDrawColor(203,213,225);pdf.setFillColor(248,250,252);pdf.roundedRect(M,y,C,125,3,3,"FD");
 if(lapida)image(lapida,y+4,117);else{pdf.setFont("helvetica","italic");pdf.setFontSize(10);pdf.setTextColor(100,116,139);pdf.text("No hay fotografia de lapida registrada.",W/2,y+63,{align:"center"});}
 pdf.addPage();head("DATOS ASOCIADOS A LA BOVEDA");y=39;pdf.setTextColor(30,41,59);pdf.setFont("helvetica","bold");pdf.setFontSize(11);pdf.text("FALLECIDOS REGISTRADOS: "+people.length+" · N.N.: "+people.filter(isNN).length,M,y);y+=10;
 if(!people.length){pdf.setFont("helvetica","normal");y=para("No hay fallecidos asociados a esta bóveda.",M,y,10);}
 people.forEach((p,i)=>{if(y>238){pdf.addPage();head("DATOS DE FALLECIDOS");y=39;}pdf.setTextColor(6,95,70);pdf.setFont("helvetica","bold");y=para((i+1)+". "+(p.nombre_completo||"Sin nombre registrado"),M,y,10);pdf.setTextColor(51,65,85);pdf.setFont("helvetica","normal");
  ["Nacimiento: "+(p.fecha_nacimiento||"No registrado"),"Fallecimiento: "+(p.fecha_fallecimiento||"No registrado"),"Edad inscrita: "+(p.edad_inscrita||"No registrada")].forEach(t=>{y=para(t,M+3,y,9);});
  if(isNN(p))y=para("N.º de protocolo: "+(String(p.identificador_complementario||"").trim()||"No registrado"),M+3,y,9);
  if(p.dedicatoria)y=para("Dedicatoria: "+p.dedicatoria,M+3,y,9);y+=4;
 });
 if(vault.observaciones){if(y>260){pdf.addPage();head("OBSERVACIONES");y=39;}pdf.setTextColor(30,41,59);pdf.setFont("helvetica","bold");pdf.setFontSize(10);pdf.text("OBSERVACIONES",M,y);y+=7;pdf.setFont("helvetica","normal");y=para(vault.observaciones,M,y,9);}
 if(general){if(y>155){pdf.addPage();head("REGISTRO FOTOGRAFICO");y=40;}pdf.setTextColor(30,41,59);pdf.setFont("helvetica","bold");pdf.setFontSize(10);pdf.text("FOTOGRAFIA GENERAL DE LA BOVEDA",M,y);image(general,y+7,95);}
 const total=pdf.internal.getNumberOfPages();for(let i=1;i<=total;i++){pdf.setPage(i);foot();pdf.setFontSize(8);pdf.setTextColor(100,116,139);pdf.text("Pagina "+i+" de "+total,W-M,291,{align:"right"});}return pdf;
}
function safe(v){return String(v??"").trim().replace(/[\\/:*?"<>|]/g,"_").replace(/\s+/g," ").slice(0,80)||"SIN_DATO";}
function progress(done,total,status,msg){const pct=total?Math.round(done/total*100):0;$("#lbpProgress").classList.add("show");$("#lbpStatus").textContent=status;$("#lbpPercent").textContent=pct+"%";$("#lbpFill").style.width=pct+"%";$("#lbpMessage").textContent=msg||"";}
async function generate(){
 if(busy)return;if(!window.jspdf?.jsPDF){alert("La librería PDF no está disponible. Actualiza la página e inténtalo de nuevo.");return;}if(!window.JSZip){alert("No fue posible cargar el generador ZIP. Comprueba tu conexión.");return;}
 busy=true;$("#lbpGenerate").disabled=true;$("#lbpCancel").disabled=true;$("#lbpClose").disabled=true;resetProgress();
 let currentVaultLabel="";let currentStage="consulta de bóvedas";
 try{
  progress(0,1,"Consultando bóvedas","Verificando los filtros seleccionados...");
  const data=await fetchRecords(),vaults=(data.sepulturas||[]).slice().sort((a,b)=>cmp(a.pabellon,b.pabellon)||cmp(a.galeria,b.galeria)||cmp(a.fila,b.fila)||String(a.serial||"").localeCompare(String(b.serial||""),"es",{numeric:true})||cmp(a.id,b.id));
  if(!vaults.length)throw new Error("No se encontraron bóvedas para los filtros seleccionados.");
  const peopleMap=new Map(),photoMap=new Map();(data.fallecidos||[]).forEach(p=>{const k=String(p.sepultura_id);if(!peopleMap.has(k))peopleMap.set(k,[]);peopleMap.get(k).push(p);});
  (data.fotografias||[]).forEach(p=>{const k=String(p.sepultura_id);if(!photoMap.has(k))photoMap.set(k,[]);photoMap.get(k).push(p);});
  const zip=new JSZip(),root=zip,warnings=[];let done=0;
  for(const v of vaults){
   currentVaultLabel=v.serial||("Bóveda "+v.id);currentStage="procesar registros y fotografías";
   const people=peopleMap.get(String(v.id))||[],photos=photoMap.get(String(v.id))||[];
   const lp=photos.find(p=>String(p.tipo_fotografia).toLowerCase()==="lapida")||photos[0],gp=photos.find(p=>["boveda","general"].includes(String(p.tipo_fotografia).toLowerCase()));
   let li=null,gi=null;progress(done,vaults.length,"Generando PDF "+(done+1)+" de "+vaults.length,(v.serial||"Bóveda "+v.id)+" · Galería "+v.galeria+" · Fila "+v.fila);
   if(lp)try{li=await getPhoto(lp.id);}catch(e){warnings.push((v.serial||v.id)+": foto de lápida no disponible: "+e.message);}
   if(gp)try{gi=await getPhoto(gp.id);}catch(e){warnings.push((v.serial||v.id)+": foto general no disponible: "+e.message);}
   currentStage="generar PDF";
   const pdf=makePdf(v,people,li,gi),blob=pdf.output("blob");
   currentStage="agregar PDF al ZIP";
   const folder=root.folder("PABELLON "+safe(v.pabellon)).folder("GALERIA "+safe(v.galeria)).folder("FILA "+safe(v.fila)).folder("PDFS INDIVIDUALES POR BOVEDA");
   const firstNN=people.find(p=>isNN(p)&&String(p.identificador_complementario||"").trim());
    const protocolSuffix=firstNN?"_"+safe(firstNN.identificador_complementario):"";
    folder.file(safe(v.serial||("BOVEDA_"+v.id))+protocolSuffix+".pdf",blob);done++;progress(done,vaults.length,"PDF "+done+" de "+vaults.length+" listo",(v.serial||"Bóveda "+v.id)+" agregado al ZIP.");
  }
  currentVaultLabel="";currentStage="comprimir ZIP";
  if(warnings.length)root.file("OBSERVACIONES_DE_DESCARGA.txt","LAPIS - Observaciones de descarga\n\nAlgunas fotografías no pudieron recuperarse:\n"+warnings.join("\n"));
  progress(vaults.length,vaults.length,"Comprimiendo archivos","Creando el ZIP organizado por pabellón, galería y fila...");
  const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:5}},m=>progress(vaults.length,vaults.length,"Comprimiendo archivos","Compresión: "+Math.round(m.percent)+"%"));
  const url=URL.createObjectURL(blob),a=document.createElement("a"),cem=cemeteries.find(c=>String(c.id)===$("#lbpCemetery").value),p=n($("#lbpPavilion").value),g=n($("#lbpGallery").value),r=n($("#lbpRow").value),scope=$("#lbpScope").value;
  a.href=url;a.download="LAPIS_"+safe(cem?.nombre||"CEMENTERIO")+"_"+(scope==="pavilion"?"PABELLON_"+p:scope==="gallery"?"PABELLON_"+p+"_GALERIA_"+g:"PABELLON_"+p+"_GALERIA_"+g+"_FILA_"+r)+".zip";
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  progress(vaults.length,vaults.length,"Descarga preparada",vaults.length+" PDF(s) incluidos."+ (warnings.length?" "+warnings.length+" aviso(s) de fotografías; revisa OBSERVACIONES_DE_DESCARGA.txt.":""));
 }catch(e){const detail=(e.message||"Error inesperado.")+(currentVaultLabel?" · Bóveda: "+currentVaultLabel:"")+" · Etapa: "+currentStage;console.error("[LAPIS descarga masiva]",{error:e,vault:currentVaultLabel,stage:currentStage});progress(0,1,"No se pudo completar la descarga",detail);}
 finally{busy=false;$("#lbpGenerate").disabled=false;$("#lbpCancel").disabled=false;$("#lbpClose").disabled=false;updateSummary();}
}
window.LAPISBulkPdf={open:open,close:close};
})();