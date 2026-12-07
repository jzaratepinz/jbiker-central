const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const origin="https://demo.invalid",app=origin+"/jbiker-central/",version="jbiker-central-shell-v50";
const matching=app+"index.html", other=["cuentas-moto-iphone-v84","nufri-cache-v2"];
const handlers={},deleted=[],writes=[],cache={"match":async request=>request===matching?{status:200,body:"v50 shell"}:null};
let failure=false,status=200;
const scope={
  location:{origin,href:app+"service-worker.js"},
  addEventListener:(event,fn)=>{handlers[event]=fn},
  clients:{claim:async()=>{}},skipWaiting:async()=>{}
};
const ctx={self:scope,URL,Response,fetch:async()=>{if(failure)throw Error("without network");return {status,body:status===200?"network":"error"};},
  caches:{keys:async()=>["jbiker-central-shell-v49",version,...other],delete:async item=>{deleted.push(item)},open:async key=>{assert.equal(key,version);return cache}}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,"../service-worker.js"),"utf8"),ctx);
async function request(url,mode="navigate",method="GET"){
 let reply;handlers.fetch({request:{url,mode,method},respondWith(r){reply=r;}});
 return reply?await reply:undefined;
}
(async()=>{
 let activation;handlers.activate({waitUntil(p){activation=p;}});await activation;
 assert.deepEqual(deleted,["jbiker-central-shell-v49"]);
 assert.equal((await request(app)).body,"network");
 status=503;assert.equal((await request(app)).body,"v50 shell");
 status=404;assert.equal((await request(app)).status,404);
 failure=true;assert.equal((await request(app+"?v=50")).body,"v50 shell");
 assert.equal(await request(app+"?token=mock"),undefined);
 assert.equal(await request(origin+"/cuentas-de-moto/"),undefined);
 assert.equal(await request(origin+"/Nufri-/index.html","cors"),undefined);
 assert.equal(await request(app,"cors","POST"),undefined);
 console.log("Conserva cachés ajenas, navegación de recuperación directa, respaldo sin red y HTTP 404 distinguible.");
})().catch(e=>{console.error(e);process.exitCode=1;});
