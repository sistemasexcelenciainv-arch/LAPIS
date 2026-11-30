(() => {
const $=id=>document.getElementById(id), log=s=>{$("log").textContent+=s+"\n";$("log").scrollTop=$("log").scrollHeight;};
const read=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
$("start").addEventListener("click",async()=>{
 const mf=$("manifest").files[0], files=[...$("photos").files], btn=$("start");
 $("log").textContent=""; $("bar").style.width="0%";
 if(!mf||files.length!==27){$("status").textContent="Selecciona el manifiesto y exactamente 27 fotografías JPG.";return;}
 btn.disabled=true;
 try{
  const manifest=JSON.parse(await mf.text());
  if(!Array.isArray(manifest.vaults)||manifest.vaults.length!==27)throw new Error("El manifiesto no contiene 27 bóvedas.");
  const byName=new Map(files.map(f=>[f.name,f]));
  let done=0;
  for(const v of manifest.vaults){
   const file=byName.get(v.photo_filename);
   if(!file)throw new Error("No se encontró la fotografía "+v.photo_filename);
   if(v.people?.length<1)throw new Error(v.serial+" no tiene personas asociadas.");
   const base64=await read(file);
   const response=await fetch("/api/historical-import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    serial:v.serial,fallecidos:v.people.map(p=>({
     nombre_completo:p.nombre_completo,fecha_nacimiento:p.fecha_nacimiento,
     fecha_fallecimiento:p.fecha_fallecimiento,edad_inscrita:p.edad_inscrita,dedicatoria:p.dedicatoria
    })),photoName:file.name,photoMimeType:"image/jpeg",photoBase64:base64
   })});
   const data=await response.json();
   if(!response.ok||!data.success)throw new Error(v.serial+": "+(data.error||"Error de servidor"));
   done++; $("bar").style.width=(done/27*100)+"%";
   $("status").textContent=`Procesadas ${done} de 27 bóvedas`;
   log(`${v.serial}: ${data.fallecidos_insertados} fallecido(s) nuevo(s), ${data.fallecidos_ya_existentes} ya existentes, foto registrada.`);
  }
  $("status").textContent="Importación terminada: 27 bóvedas procesadas.";
  log("FINALIZADO. Verifica Consulta de bóvedas antes de cerrar.");
 }catch(e){$("status").textContent="Proceso detenido. Corrige el error y revisa el inventario antes de reintentar.";log("ERROR: "+e.message);}
 finally{btn.disabled=false;}
});
})();