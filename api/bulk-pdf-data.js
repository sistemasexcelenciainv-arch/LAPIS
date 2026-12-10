const { getSupabaseAdmin } = require("./_lib/supabase-admin");
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").map(part => {
    const i=part.indexOf("="); if(i<0) return ["",""];
    const k=part.slice(0,i).trim(), v=part.slice(i+1).trim();
    try{return [k,decodeURIComponent(v)];}catch{return [k,v];}
  }).filter(([k])=>k));
}
async function fetchAll(makeQuery) {
  const rows=[], size=1000;
  for(let from=0;;from+=size){
    const {data,error}=await makeQuery().range(from,from+size-1);
    if(error) throw error;
    const page=data||[]; rows.push(...page);
    if(page.length<size) break;
  }
  return rows;
}
function positiveInt(value) {
  if(value===undefined || value===null || value==="") return null;
  const n=Number(value); return Number.isSafeInteger(n)&&n>0?n:null;
}
module.exports=async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  res.setHeader("Content-Type","application/json; charset=utf-8");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Método no permitido."});}
  const token=cookies(req).lapis_access_token;
  if(!token) return res.status(401).json({error:"Sesión no encontrada."});
  const cemeteryId=positiveInt(req.query.cementerio_id);
  if(!cemeteryId) return res.status(400).json({error:"Selecciona un cementerio válido."});
  const mode=String(req.query.mode||"locations");
  if(!["locations","records"].includes(mode)) return res.status(400).json({error:"Modo de consulta no válido."});
  const pavilion=positiveInt(req.query.pabellon), gallery=positiveInt(req.query.galeria), row=positiveInt(req.query.fila);
  if(mode==="records"&&!pavilion) return res.status(400).json({error:"Debes seleccionar un pabellón."});
  if(mode==="records"&&row&&!gallery) return res.status(400).json({error:"La fila requiere una galería."});
  try{
    const db=getSupabaseAdmin();
    const {data:auth,error:authError}=await db.auth.getUser(token);
    if(authError||!auth?.user) return res.status(401).json({error:"Sesión no válida."});
    const {data:staff,error:userError}=await db.from("funcionarios").select("username, rol, activo").eq("user_id",auth.user.id).maybeSingle();
    if(userError) throw userError;
    if(!staff||!staff.activo||!["administrador","funcionario"].includes(staff.rol)) return res.status(403).json({error:"Usuario no autorizado."});
    let query=db.from("sepulturas").select(mode==="locations"?"id, pabellon, galeria, fila":"id, serial, cementerio_id, codigo_original, codigo_inventario, pabellon, galeria, fila, estado, observaciones").eq("cementerio_id",cemeteryId);
    if(pavilion) query=query.eq("pabellon",pavilion);
    if(gallery) query=query.eq("galeria",gallery);
    if(row) query=query.eq("fila",row);
    const vaults=await fetchAll(()=>query.order("pabellon").order("galeria").order("fila").order("id"));
    if(mode==="locations") return res.status(200).json({authenticated:true,ubicaciones:vaults});
    if(!vaults.length) return res.status(200).json({authenticated:true,sepulturas:[],fallecidos:[],fotografias:[]});
    const ids=vaults.map(v=>v.id), people=[], photos=[];
    for(let i=0;i<ids.length;i+=500){
      const chunk=ids.slice(i,i+500);
      const [p,f]=await Promise.all([
        fetchAll(()=>db.from("fallecidos").select("id, sepultura_id, nombre_completo, es_nn, identificador_complementario, fecha_nacimiento, fecha_fallecimiento, edad_inscrita, dedicatoria").in("sepultura_id",chunk).order("nombre_completo")),
        fetchAll(()=>db.from("sepultura_fotos").select("id, sepultura_id, tipo_fotografia, nombre_original, tipo_archivo, tamano_bytes, creado_en").in("sepultura_id",chunk).order("id"))
      ]);
      people.push(...p); photos.push(...f);
    }
    return res.status(200).json({authenticated:true,sepulturas:vaults,fallecidos:people,fotografias:photos});
  }catch(error){
    console.error("[LAPIS BULK PDF]",{message:error?.message,code:error?.code,details:error?.details});
    return res.status(500).json({error:"No fue posible preparar los registros para la descarga masiva."});
  }
};