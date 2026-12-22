/* Lado Electron de RandomHistorias (historias.cjs y cola.cjs) con Electron, Drive y disco de mentira.
 *   node tools/pruebas_historias/electron.cjs       (desde app/; trabaja en una carpeta temporal) */
const Module=require("module"),fs=require("fs"),path=require("path"),crypto=require("crypto"),{spawnSync}=require("child_process");
const EL=path.join(__dirname,"..","..","electron"),T=fs.mkdtempSync(path.join(require("os").tmpdir(),"rh-"));
fs.rmSync(T,{recursive:true,force:true});fs.mkdirSync(T+"/proy/historias",{recursive:true});fs.mkdirSync(T+"/proy/guiones",{recursive:true});fs.mkdirSync(T+"/entregas/OTRO SHORT",{recursive:true});
process.env.RANDOMHISTORIAS_DIR=T+"/proy";
const H={};const nada=()=>{};const el={ipcMain:{handle:(n,f)=>H[n]=f,on:nada},app:{on:nada,getPath:()=>T+"/ud",getVersion:()=>"0",whenReady:()=>({then:nada}),isPackaged:false},nativeImage:{createFromPath:()=>({isEmpty:()=>true})},shell:{},safeStorage:{isEncryptionAvailable:()=>false},BrowserWindow:{getAllWindows:()=>[]}};
const carp={carpetasHistorias:()=>({historias:T+"/proy",entregas:T+"/entregas"}),carpetasDe:()=>({bruto:T+"/brutos",trabajo:T+"/trab"}),dirDatos:()=>T+"/dat",archivoCarpetas:()=>T+"/c.json",perfilActivo:()=>"x"};
const reg={anotar:(...a)=>LOG.push(a.join(" "))};const LOG=[];
const o=Module._load;Module._load=function(r,p,m){if(r==="electron")return el;if(/carpetas\.cjs$/.test(r))return carp;if(/registro\.cjs$/.test(r))return reg;if(/(actualizar|almacen)\.cjs$/.test(r))return{};return o.call(this,r,p,m)};
const si=setInterval;global.setInterval=(f,t)=>{const x=si(f,t);x.unref();return x};
process.on("uncaughtException",e=>console.log("  (excepción no controlada:",e.code||e.message,")"));
const lim=(p,ms)=>Promise.race([p,new Promise(o=>setTimeout(()=>o("COLGADO (nunca responde)"),ms))]);
(async()=>{
 const cola=require(EL+"/cola.cjs");
 global.fetch=async()=>new Response(new ReadableStream({start(c){this.n=0},pull(c){if(this.n++<40)c.enqueue(new Uint8Array(65536));else c.close()}}));
 fs.mkdirSync(T+"/brutos/a.mp4.bajando",{recursive:true});
 console.log("1) disco que falla al bajar un clip:",await lim(cola.bajar("p","t",[{id:"abcdefghijkl",rel:"a.mp4",bytes:1}],nada).then(()=>"ok",e=>"error claro: "+e.code),3000));
 console.log("   bajada normal:",await lim(cola.bajar("p","t",[{id:"abcdefghijkl",rel:"b.mp4",bytes:1}],nada).then(()=>fs.statSync(T+"/brutos/b.mp4").size,e=>e.message),3000));
 require(EL+"/historias.cjs");
 // relevo con la copia más nueva que la huella del pedido
 const src=T+"/src";fs.mkdirSync(src+"/historias/84_toque_suelo",{recursive:true});fs.writeFileSync(src+"/historias/84_toque_suelo/titulo.txt","HOLA");
 spawnSync("C:/Windows/System32/tar.exe",["-czf",T+"/r.tgz","-C",src,"historias/84_toque_suelo"]);
 const buf=fs.readFileSync(T+"/r.tgz"),md5=crypto.createHash("md5").update(buf).digest("hex");
 global.fetch=async(u)=>/fields=md5Checksum/.test(u)?Response.json({md5Checksum:md5}):new Response(buf);
 console.log("2) relevo con huella vieja:",JSON.stringify(await H["estudio-relevo-recibir"]({},"84_toque_suelo","t","arch","0".repeat(32))),fs.existsSync(T+"/proy/historias/84_toque_suelo/titulo.txt"));
 global.fetch=async(u)=>/fields=md5Checksum/.test(u)?Response.json({md5Checksum:"f".repeat(32)}):new Response(buf);
 console.log("   copia rota de verdad:",JSON.stringify(await H["estudio-relevo-recibir"]({},"85_x","t","arch","f".repeat(32))));
 // sin título
 fs.mkdirSync(T+"/proy/historias/90_sin_titulo",{recursive:true});fs.writeFileSync(T+"/entregas/desktop.ini","x");
 fs.mkdirSync(T+"/proy/estudio",{recursive:true});fs.writeFileSync(T+"/proy/estudio/ajustes.json",'{"equipoDePaso":true}');
 global.fetch=async(u,op)=>{const m=(op||{}).method;if(m==="PUT")return Response.json({id:"i",md5Checksum:crypto.createHash("md5").update("x").digest("hex")});if(/uploadType/.test(u))return new Response("",{headers:{location:"http://s"}});return Response.json({files:[{id:"c"}],id:"c"})};
 const r=await H["estudio-drive-subir"]({sender:{send:nada}},"90_sin_titulo","t","RandomHistorias","short");
 console.log("3) subir sin título (equipo de paso):",JSON.stringify(r).slice(0,140),"| la carpeta de entregas sigue:",fs.existsSync(T+"/entregas/OTRO SHORT"));
 // estudio.json cortado → ¿pide revisión?
 const c=T+"/proy/historias/91_corte";fs.mkdirSync(c);for(const f of ["titulo.txt","narracion.txt","planos.py"])fs.writeFileSync(c+"/"+f,"x");
 const est=JSON.stringify({creado:"2026",idea:{titulo:"x"},revisiones:{}});
 for(const [n,t] of [["bueno",est],["cortado",est.slice(0,20)]]){fs.writeFileSync(c+"/estudio.json",t);const e=await H["estudio-etapas"]({}, "91_corte");console.log("4) estudio.json",n,"→ guion:",e.etapas[0].estado)}
 // cifras
 fs.writeFileSync(c+"/rodar.py","");fs.writeFileSync(T+"/proy/guiones/historia-91-x.md","**Contador: NO.** nada de cifras sobre la cabeza");fs.writeFileSync(c+"/planos.py",'("s01", "a", "b")');fs.mkdirSync(c+"/planos_fotos");fs.writeFileSync(c+"/planos_fotos/s01.png","x");
 const e=await H["estudio-etapas"]({},"91_corte");console.log("5) guion «Contador: NO» → escribir:",e.etapas.find(x=>x.id==="escribir").estado);
 fs.rmSync(T,{recursive:true,force:true});process.exit();
})();
