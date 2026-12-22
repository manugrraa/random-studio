/* Programar en YouTube (src/programar_historias.jsx) con un canal, una lista compartida y un disco de mentira.
 *   node tools/pruebas_historias/youtube.cjs        (desde app/; no toca nada real) */
const path=require("path"),fs=require("fs"),os=require("os");const APP=path.join(__dirname,"..",".."),OUT=path.join(fs.mkdtempSync(path.join(os.tmpdir(),"rh-")),"p.cjs");const esb=require("esbuild");
const DIA=86400000,MIN=60000;
(async()=>{
 await esb.build({entryPoints:[APP+"/src/programar_historias.jsx"],bundle:true,format:"cjs",outfile:OUT,platform:"node",jsx:"transform",logLevel:"error",plugins:[{name:"m",setup(b){
  b.onResolve({filter:/^\.\/(remoto|datos|avisos|base|ideas_nube)$|^react(-dom)?$/},a=>({path:a.path,namespace:"stub"}));
  b.onLoad({filter:/.*/,namespace:"stub"},()=>({contents:"module.exports=globalThis.__M",loader:"js"}));
  b.onLoad({filter:/programar_historias\.jsx$/},a=>({contents:fs.readFileSync(a.path,"utf8")+"\nexport {vueltaFondo as __vuelta};",loader:"jsx"}));}}]});
 let S;
 const st={};global.localStorage={getItem:k=>k in st?st[k]:null,setItem:(k,v)=>{st[k]=String(v)},removeItem:k=>{delete st[k]}};
 global.sessionStorage=localStorage;global.window={dispatchEvent(){},addEventListener(){},studioFS:{}};global.Event=class{};Object.defineProperty(global,"navigator",{value:{onLine:true},configurable:true});
 const T0=Date.now;let now=new Date(2026,11,22,12,0).getTime();Date.now=()=>now;
 global.setTimeout=((o)=>(f,t,...a)=>o(f,Math.min(t,1),...a))(setTimeout);
 const M=global.__M={useState(){},createElement(){},getSyncCode:()=>"x-randomhistorias",ytAuthHeader:()=>({}),ytEnsureToken:async()=>true,ytGetTokens:()=>({access_token:"t"}),ytIsConnected:()=>true,
  ytGetChannelStats:async()=>S.canal,ytSetThumbnail:async()=>{},ytUpdateSchedule:async(id,iso)=>{const v=S.tubo.find(x=>x.id===id);S.log.push("HORA "+id+(v&&v.priv==="public"?" (¡ESTABA PÚBLICO → PRIVADO!)":""));if(v){v.priv="private";v.publishAt=iso}},ytUpdateVideoMeta:async()=>{},
  avisar:(a,b)=>S.log.push("aviso: "+a),terminadasEstado:()=>({filas:S.filas}),sincronizarTerminadas:async()=>{},bajarTerminada:async n=>{S.log.push("baja de Drive "+n);if(S.sinDrive)return{ok:false,error:"no está en Drive"};S.aqui.add(n);return{ok:true}},
  ponerYtTerminada:async(n,c)=>{const f=S.filas.find(x=>x.nombre===n);f.yt={...f.yt,...c,cambio:new Date(now).toISOString()};if(S.sinServidor&&S.sinServidor(c))throw new Error("Failed to fetch");S.server[n]=f.yt.estado;return f.yt},
  leerIdeasNube:async()=>({ideas:[],fecha:1}),fechaIdeasNube:async()=>1};
 global.fetch=async(u)=>{u=String(u);if(/playlistItems/.test(u))return Response.json({items:S.tubo.map(v=>({contentDetails:{videoId:v.id,videoPublishedAt:v.priv==="public"?new Date(now-3600000).toISOString():undefined},snippet:{title:v.title},status:{privacyStatus:v.priv}}))});
  const ids=(u.match(/[?&]id=([^&]+)/)||[])[1];if(ids)return Response.json({items:decodeURIComponent(ids).split(",").map(id=>S.tubo.find(v=>v.id===id)).filter(v=>v&&(S.canal.id===m.CANAL_HISTORIAS||v.priv==="public")).map(v=>({id:v.id,status:{privacyStatus:v.priv,publishAt:v.publishAt,uploadStatus:"processed"},processingDetails:{processingStatus:"succeeded"}}))});return Response.json({items:[]})};
 const cargar=()=>{delete require.cache[require.resolve(OUT)];return require(OUT)};let m=cargar();
 const nuevo=(o)=>{for(const k in st)delete st[k];st.rh_yt_auto="0";st.rh_yt_fondo=JSON.stringify({canal:o.canalLeido||0,recordado:now,recopMirada:now});S={log:[],server:{},tubo:[],aqui:new Set(),canal:{id:m.CANAL_HISTORIAS,title:"RH"},...o};S.filas=o.filas.map(f=>({fecha:new Date(now-3*DIA).toISOString(),...f}));
  let n=0;window.studioFS={terminadasLocales:async()=>({ok:true,origen:!!S.origen}),rhYtArchivos:async x=>({aqui:S.aqui.has(x),mp4:x}),ytUpload:async({meta})=>{const id="NUEVO"+(++n);S.log.push("SUBE «"+meta.snippet.title+"»");S.tubo.push({id,title:meta.snippet.title,priv:"private",publishAt:meta.status.publishAt});return{videoId:id}},redesPortada:async()=>null};m=cargar();};
 const iso=t=>new Date(t).toISOString(),ver=()=>S.filas.map(f=>f.nombre+"="+((f.yt||{}).estado||"propuesto")).join(", ");
 const paso=async(k=1)=>{for(let i=0;i<k;i++){await m.__vuelta();await new Promise(r=>setImmediate(r));await new Promise(r=>setTimeout(r,5));now+=5*MIN}now=new Date(2026,11,22,12,0).getTime()};
 const caso=async(t,f)=>{console.log("· "+t);try{await f()}catch(e){console.log("   lanza:",e.message)}console.log("   →",ver(),"|",S.log.filter(x=>!/^aviso: Short prog/.test(x)).join("; ")||"(nada)")};
 await caso("pedido del móvil con solo el Ordenador encendido",async()=>{nuevo({filas:[{nombre:"UNO",yt:{estado:"pedido",cuando:iso(now+5*3600000),cambio:iso(now-10*MIN)}}]});await paso(3)});
 await caso("portátil: un pedido imposible (sin vídeo ni Drive) y otro bueno detrás",async()=>{nuevo({origen:true,sinDrive:true,filas:[{nombre:"MALO",yt:{estado:"pedido",cuando:iso(now+5*3600000),cambio:iso(now)}},{nombre:"BUENO",yt:{estado:"pedido",cuando:iso(now+6*3600000),cambio:iso(now)}}]});S.aqui.add("BUENO");await paso(4)});
 await caso("Ordenador: programado de ayer que ya es público",async()=>{nuevo({tubo:[{id:"v1",title:"AYER",priv:"public"}],filas:[{nombre:"AYER",yt:{estado:"programado",videoId:"v1",cuando:iso(now-DIA)}}]});await paso(2)});
 await caso("«error» con su vídeo aún privado en YouTube, y se vuelve a programar",async()=>{nuevo({origen:true,tubo:[{id:"v1",title:"PRIV",priv:"private"}],filas:[{nombre:"PRIV",yt:{estado:null,videoId:"v1"}}]});S.aqui.add("PRIV");await m.subirYt("PRIV",{cuando:now+3*3600000});console.log("   vídeos en el canal:",S.tubo.length)});
 await caso("subida cortada que sí llegó a YouTube, y se vuelve a programar",async()=>{nuevo({origen:true,canalLeido:now,tubo:[{id:"v1",title:"CORTE",priv:"private",publishAt:iso(now+3*3600000)}],filas:[{nombre:"CORTE",yt:{estado:"error"}}]});S.aqui.add("CORTE");await m.subirYt("CORTE",{cuando:now+3*3600000});console.log("   vídeos en el canal:",S.tubo.length)});
 await caso("se va internet justo al apuntar «Programado»",async()=>{let corta=true;nuevo({origen:true,sinServidor:c=>corta&&c.estado==="programado"||(corta&&"aviso" in c),filas:[{nombre:"RED",yt:{}}]});S.aqui.add("RED");await m.subirYt("RED",{cuando:now+3*3600000});await new Promise(r=>setTimeout(r,10));corta=false;await paso(2);console.log("   lo que ven los demás equipos:",S.server.RED)});
 await caso("sin lista compartida al empezar (otro equipo no se enteraría)",async()=>{nuevo({origen:true,sinServidor:()=>true,filas:[{nombre:"SOLO",yt:{}}]});S.aqui.add("SOLO");await m.subirYt("SOLO",{cuando:now+3*3600000})});
 await caso("arrastrar en el calendario uno que ya salió y aún dice «Programado»",async()=>{nuevo({tubo:[{id:"v1",title:"SALIO",priv:"public"}],filas:[{nombre:"SALIO",yt:{estado:"programado",videoId:"v1",cuando:iso(now-DIA)}}]});await m.cambiarProgramado({nombre:"SALIO",yt:S.filas[0].yt,cuando:now-DIA,fila:S.filas[0]},{cuando:now+DIA})});
 await caso("permiso de otro canal: un privado no se ve",async()=>{nuevo({canal:{id:"UCotro",title:"otro"},origen:true,canalLeido:now,tubo:[{id:"v1",title:"P",priv:"private"}],filas:[{nombre:"P",yt:{estado:"programado",videoId:"v1",cuando:iso(now-3600000)}}]});await paso(1)});
 await caso("subida normal",async()=>{nuevo({origen:true,filas:[{nombre:"NORMAL",yt:{}}]});S.aqui.add("NORMAL");await m.subirYt("NORMAL",{cuando:now+3*3600000})});
 const items=Array.from({length:12},(_,k)=>({estado:"programado",cuando:new Date(2026,11,22+Math.floor(k/3),[17,20,23][k%3],10).getTime()}));
 console.log("· 4 días llenos: primer hueco libre a 30 días →",(m.huecosLibres(items,["17:10","20:10","23:10"],now,720)[0]?new Date(m.huecosLibres(items,["17:10","20:10","23:10"],now,720)[0]).toString().slice(0,21):"ninguno"));
 process.exit();
})();
