/* Local browser regression test; Neon and internet requests are never contacted. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = path.resolve(__dirname, "..");
const original = {
  motos: [{ id:"m1", marca:"Benelli", modelo:"TNT", placa:"ABC-12D", cliente:"Cliente QA", telefono:"3000000000", anio:2023, estado:"Registrada" }],
  partes: [{ id:"p1", nombre:"Filtro", ref:"QA-01", aplica:"Benelli", stock:6, precio:10000 }],
  cotizaciones: [{ id:"q1", num:"JB-001", cliente:"Cliente QA", moto:"m1", fecha:"2026-12-06", detalle:"Servicio", total:100000, estado:"Entregada", ordenId:"o1" }],
  ordenes: [{ id:"o1", num:"OT-001", motoId:"m1", cotizacionId:"q1", cliente:"Cliente QA", estado:"Entregada", entregada:"2026-12-06T15:30:00Z", recibido:"2026-12-06T14:30:00Z", pagos:[{ valor:20000, medio:"Efectivo", fecha:"2026-12-06T15:30:00Z" }], repuestosUsados:[] }],
  citas:[], gastos:[], compras:[], movimientosInventario:[],
  serviciosFrecuentes:[{nombre:"Ajuste QA", conceptos:[{concepto:"Lubricación QA", tipo:"mano_obra", cantidad:1, valor:25050}]}],
};
const user = { id:"account", email:"qa@example.invalid", name:"Taller QA" };
const mock = `
const currentUser=${JSON.stringify(user)};
export function createClient() {
 return {
  auth: {
   getSession: async()=>({data:sessionStorage.getItem("qa-signedout")?null:{user:currentUser}}),
   updateUser: async values=>{ Object.assign(currentUser, values); return {error:null}; },
   signOut: async()=>{ await fetch("/__signout", {method:"POST"}); sessionStorage.setItem("qa-signedout","1"); return {error:null}; },
  },
  rpc: async name=>({data:name==="jbiker_principal_id"?"workshop":name==="jbiker_list_admins"?[]:true}),
  from: () => {
   const filters={}; let kind="read", body;
   const query={
    eq(key,value){filters[key]=value;return query;}, limit(){return query;}, select(){return query;},
    update(value){ kind="update";body=value;return query; }, insert(value){kind="insert";body=value;return query;},
    then(resolve,reject){return fetch("/__snapshot",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({kind,filters,body})}).then(r=>r.json()).then(resolve,reject);},
   };return query;
  },
 };
}`;
let store, log, fail;
function reset(){store={payload:structuredClone(original),updated_at:"2026-12-06T00:00:00+00:00"}; log=[]; fail=false;}
let origin;
const server = http.createServer(async (req,res)=>{
 const pathname = new URL(req.url,"http://localhost").pathname;
 if (pathname==="/__signout"){log.push("signout");res.end("{}");return;}
 if(pathname==="/__snapshot"){
   let text="";for await(const chunk of req)text+=chunk;
   const {kind,filters,body}=JSON.parse(text);
   log.push(kind);
   let data=[], error=null;
   if(kind==="read")data=[store];
   else if(fail)error={message:"Red no disponible"};
   else if(kind==="update"&&filters.user_id==="workshop"&&filters.updated_at===store.updated_at){
     store={payload:body.payload,updated_at:body.updated_at};data=[{updated_at:store.updated_at}];
   }
   res.setHeader("content-type","application/json");res.end(JSON.stringify({data,error}));return;
 }
 if(pathname==="/__neon.js"){res.setHeader("content-type","text/javascript");res.end(mock);return;}
 const rel=pathname==="/"?"index.html":pathname.slice(1);
 if (!/^(?:[\w.-]+|icons\/[\w.-]+)$/.test(rel)){res.writeHead(404).end();return;}
 try {
   let content=fs.readFileSync(path.join(root,rel));
   const ext=path.extname(rel);
   if(rel==="cloud-sync.js")content=content.toString().replace(/https:\/\/esm\.sh\/[^"]+/,"/__neon.js");
   if (rel==="pwa.js") content="";
   const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".webmanifest":"application/manifest+json"};
   res.setHeader("content-type",mime[ext]||"application/octet-stream");res.end(content);
 } catch {res.writeHead(404).end();}
});
const snapshot = page => page.evaluate(()=>JSON.parse(localStorage.getItem("jbiker-central")));
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));origin="http://127.0.0.1:"+server.address().port;
 const executablePath = process.env.CHROMIUM_PATH || undefined;
 const useWebkit=process.env.JBIKER_WEBKIT==="1";
 const browser=useWebkit?await webkit.launch():await chromium.launch({executablePath,args:["--no-sandbox"]});
 try {
  const pageFor=async(width, height=850)=>{
   const phone = useWebkit && (width < 700 || height < 520);
   const page=await browser.newPage({...(phone?devices["iPhone 13"]:{}),viewport:{width,height},acceptDownloads:true});
   page.setDefaultTimeout(8000);
   const errors=[];page.on("pageerror",e=>errors.push(e.message));page.errors=errors;
   await page.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
   await page.goto(origin);await page.locator("#app-shell").waitFor({state:"visible"});return page;
  };
  assert(!/id="install-app"|>Instalar app</.test(fs.readFileSync(path.join(root,"index.html"),"utf8")));
  for (const [width,height] of [[320,568],[375,667],[390,844],[430,932],[701,768],[768,1024],[844,390],[1121,850],[1330,850]]) {
   reset(); const page=await pageFor(width,height);
   await page.evaluate(() => {
     document.getElementById("profile-name-short").textContent = "Nombre largo de administrador para comprobar recortes";
     document.getElementById("cloud-account").textContent = "nombre.muy.largo.en.el.taller@example.invalid";
     document.getElementById("cloud-status").textContent = "Sin conexión · cambios pendientes de sincronizar";
     document.getElementById("crumb").textContent = "Historial y mantenimientos";
   });
   const overlap=await page.evaluate(()=>{
    const header=document.querySelector(".workshop-header").getBoundingClientRect();
    const ids=["#home-logo",".top-crumb","#cloud-status","#profile-open","#menu-toggle","#cloud-signout","#date",".cloud-account"];
    const items=ids.map(name=>[name,document.querySelector(name)?.getBoundingClientRect()]).filter(([,box])=>box?.width&&box?.height);
    const errors=[];
    items.forEach(([name,a],i)=>{
     if(a.left<header.left-.5 || a.right>header.right+.5 || a.top<header.top-.5 || a.bottom>header.bottom+.5) errors.push(name+" fuera de la cabecera");
     for(const [other,b] of items.slice(i+1)) if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1) errors.push(name+" se cruza con "+other);
    });
    return errors;
   });
   assert.deepEqual(overlap,[],width+"×"+height);
   await page.locator("#profile-open").click();
   assert(await page.locator("#profile-panel").isVisible());
   await page.locator("#profile-close").click();
   if(width<=700) {
    assert.deepEqual((await page.locator(".mobile-quick button").allTextContents()).map(label=>label.trim()),["Resumen","Órdenes","＋ Recibir"]);
    assert.equal(await page.locator('[aria-controls="workshop-sidebar"]').count(),1);
    await page.locator("#menu-toggle").click();
    assert(await page.evaluate(()=>document.querySelector(".side").getBoundingClientRect().top>=document.querySelector(".workshop-header").getBoundingClientRect().bottom));
   }
   assert.deepEqual(page.errors,[]); await page.close();
   console.log("Cabecera",useWebkit?"WebKit/iPhone":"Chromium",width,height,"OK");
  }
  for(const width of [390,1330]){
   reset(); const profilePage=await pageFor(width);
   await profilePage.locator("#profile-open").click();
   assert.equal(await profilePage.locator("#profile-photo").getAttribute("capture"),null);
   // Also exercise the browser-native fallback decoder for a selected file.
   if(width===390)await profilePage.evaluate(()=>{window.createImageBitmap=()=>Promise.reject(new Error("use fallback"));});
   const chooserPromise=profilePage.waitForEvent("filechooser",{timeout:8000});
   await profilePage.locator("#profile-photo-pick").click();
   const chooser=await chooserPromise;
   await chooser.setFiles({name:"foto-prueba.png",mimeType:"image/png",buffer:fs.readFileSync(path.join(root,"icons","icon-192.png"))});
   await profilePage.waitForFunction(()=>document.getElementById("profile-message").textContent.includes("Foto lista"));
   assert.match(await profilePage.locator("#profile-preview").getAttribute("src"),/^data:image\/jpeg/);
   await profilePage.locator("#profile-save").click();
   await profilePage.waitForFunction(()=>document.getElementById("profile-message").textContent.includes("Perfil actualizado"));
   assert.match(await profilePage.locator("#profile-avatar").getAttribute("src"),/^data:image\/jpeg/);
   assert.deepEqual(profilePage.errors,[]); await profilePage.close();
   console.log("Selector de archivo → vista previa → guardar foto",useWebkit?"WebKit":"Chromium",width,"OK");
  }
  for(const width of [320,390,430,1330]) {
   reset(); const receiving=await pageFor(width,width<=700?640:850);
   if(width<=700) await receiving.locator(".mobile-quick [data-receive]").click();
   else await receiving.locator("#v-inicio [data-receive]").click();
   const controls=receiving.locator(".intake-checklist select");
   assert.equal(await controls.count(),7);
   const overlaps=await receiving.evaluate(() => {
    const grid=document.querySelector(".intake-checklist");
    const outer=grid.getBoundingClientRect(), rects=[...grid.querySelectorAll("select")].map(e=>e.getBoundingClientRect());
    return rects.flatMap((a,i)=>{
      const failures=[];
      if (a.left<outer.left-1 || a.right>outer.right+1 || a.height<44) failures.push("control "+i+" fuera del ancho o demasiado bajo");
      if (rects.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)) failures.push("control "+i+" se cruza con otro");
      return failures;
    });
   });
   assert.deepEqual(overlaps,[],width+"px");
   if(width<=700){
     assert(await receiving.evaluate(()=>{const g=getComputedStyle(document.querySelector(".intake-checklist"));return g.gridTemplateColumns.trim().split(/\s+/).length===1;}));
   }
   for(let i=0;i<7;i++){
     const field=controls.nth(i);
     await field.scrollIntoViewIfNeeded();
     let unobscured=await field.evaluate(e=>{const b=e.getBoundingClientRect();return document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)===e;});
     if(!unobscured){
       await field.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
       unobscured=await field.evaluate(e=>{const b=e.getBoundingClientRect();return document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)===e;});
     }
     assert(unobscured,"El control de inspección "+i+" queda debajo de otro elemento");
     await field.selectOption({index:1+i%3});
     assert.match(await field.inputValue(),/: (Sin novedad|Observación|Requiere atención)$/);
   }
   await receiving.locator("#receive-bike").selectOption("m1");
   await receiving.locator("#receive-reason").fill("Inspección de prueba");
   await receiving.locator('[name="aceptacion"]').check();
   await receiving.getByRole("button",{name:"Crear recepción"}).click();
   await receiving.locator("#bg").waitFor({state:"hidden"});
   const stored=(await snapshot(receiving)).ordenes.at(-1).checklist;
   assert.equal(stored.length,7);
   assert.equal(stored[1],"Luces y direccionales: Observación");
   assert.deepEqual(receiving.errors,[]);
   await receiving.close();
   console.log("Inspección sin cruces, 7 controles y guardado",width,"OK");
  }
  for (const width of [320,390,1330]) {
   reset();
   const bikes=store.payload.motos;
   bikes.push({...bikes[0],id:"m2",placa:"XYZ-34E"},{...bikes[0],id:"m3",placa:"QRS-01F"});
   store.payload.ordenes.push(
     {id:"h2",num:"OT-020",motoId:"m1",estado:"Recibida",recibido:"2026-12-07T02:00:00Z",kilometraje:18450,motivo:"Revisión de frenos"},
     {id:"h3",num:"OT-012",motoId:"m1",estado:"Entregada",recibido:"2026-11-05T14:00:00Z",kilometraje:16800,diagnostico:"Cambio de aceite"},
     {id:"h4",num:"OT-021",motoId:"m2",estado:"Recibida",recibido:"2026-12-07T04:00:00Z",motivo:"Otra moto"}
   );
   const motos=await pageFor(width,width===320?568:850);
   if (width<=700) await motos.locator("#menu-toggle").click();
   await motos.locator('.nav [data-view=motos]').click();
   const search=motos.locator("#find-bike"), panel=motos.locator("#bike-history-dialog");
   await search.fill("ABC-12D");
   const trigger=motos.getByRole("button",{name:"Ver historial de ABC-12D"});
   assert.equal(await motos.locator("#bikes .bike-row").count(),1);
   const buttonRect=await trigger.boundingBox();
   assert(buttonRect.x>=0&&buttonRect.x+buttonRect.width<=width&&buttonRect.height>=44);
   await trigger.click();
   await panel.waitFor({state:"visible"});
   const bounds=await panel.boundingBox();
   if(width<=700) {
     assert.equal(bounds.width,width);
     assert.equal(bounds.x,0);
     assert.equal(bounds.y,0);
     assert(await panel.getByText("Volver a Motos").isVisible());
   } else {
     assert(bounds.width<=440 && bounds.x>width/2);
     assert(await motos.locator("#v-motos").evaluate(el=>el.classList.contains("active")));
   }
   assert.match(await panel.innerText(),/3 ingresos/);
   const rows=panel.locator(".bike-visit-meta");
   assert.equal(await rows.count(),3);
   assert.deepEqual((await rows.allTextContents()).map(t=>t.split(" · ")[0]),["OT-020","OT-001","OT-012"]);
   assert.match(await rows.first().textContent(),/6.*dic.*2026/i);
   assert.equal(await panel.getByText("Otra moto").count(),0);
   assert.match(await panel.innerText(),/Revisión de frenos/);
   assert(await panel.locator(".bike-visit-bottom").first().getByText(/18[., ]450 km/).isVisible());
   if(width<=700) await panel.getByRole("button",{name:"Cerrar historial"}).click();
   else await motos.keyboard.press("Escape");
   await panel.waitFor({state:"hidden"});
   await motos.waitForFunction(()=>document.activeElement?.dataset.bikeHistory==="m1");
   assert.equal(await search.inputValue(),"ABC-12D");
   await search.fill("QRS-01F");
   await motos.getByRole("button",{name:"Ver historial de QRS-01F"}).click();
   assert.match(await panel.innerText(),/0 ingresos.*Aún no hay ingresos/s);
   await panel.getByRole("button",{name:"Cerrar historial"}).click();
   await panel.waitFor({state:"hidden"});
   await motos.evaluate(()=>{window.JBIKER_PERMISSIONS.historial=false;window.render();});
   assert.equal(await motos.locator("[data-bike-history]").count(),0);
   assert.deepEqual(motos.errors,[]);
   await motos.close();
   console.log("Historial por moto, diseño, permisos y regreso",useWebkit?"WebKit":"Chromium",width,"OK");
  }
  for (const width of [390,1330]){
   reset();const motos=await pageFor(width);
   if(width<700)await motos.locator("#menu-toggle").click();
   await motos.locator('.nav [data-view=motos]').click();
   await motos.locator("#v-motos [data-new=moto]").click();
   const plate=motos.locator("#moto-placa"), brand=motos.locator("#moto-marca"), model=motos.locator("#moto-linea");
   assert.equal(await plate.getAttribute("autocapitalize"),"characters");
   await plate.pressSequentially("xyz-41f");
   await brand.fill("benelli");
   await model.fill("trK 251-x");
   assert.equal(await plate.inputValue(),"XYZ-41F");
   assert.equal(await brand.inputValue(),"BENELLI");
   assert.equal(await model.inputValue(),"TRK 251-X");
   await motos.locator("#moto-cliente").fill("Ana de prueba");
   await motos.locator("#moto-telefono").fill("3000000100");
   await motos.locator("#moto-anio").fill("2024");
   await motos.getByRole("button",{name:"Guardar moto"}).click();
   const created=(await snapshot(motos)).motos.find(item=>item.placa==="XYZ-41F");
   assert(created && created.cliente==="Ana de prueba" && created.marca==="BENELLI" && created.modelo==="TRK 251-X");
   await motos.locator('[data-edit-moto="'+created.id+'"]').click();
   assert.equal(await model.inputValue(),"TRK 251-X");
   await brand.fill("hónda");
   await model.fill("cb 190r");
   await plate.fill("qrs-09a");
   await model.focus();
   await model.evaluate(input=>{input.setSelectionRange(1,1);});
   await motos.keyboard.insertText("x");
   assert.equal(await model.inputValue(),"CXB 190R");
   assert.equal(await model.evaluate(input=>input.selectionStart),2);
   await motos.getByRole("button",{name:"Guardar moto"}).click();
   const edited=(await snapshot(motos)).motos.find(item=>item.id===created.id);
   assert.deepEqual([edited.placa,edited.marca,edited.modelo,edited.linea,edited.cliente],["QRS-09A","HÓNDA","CXB 190R","CXB 190R","Ana de prueba"]);
   assert.deepEqual(motos.errors,[]);await motos.close();
   console.log("Mayúsculas al registrar, editar, escribir y pegar",width,"OK");
  }
  if(process.env.JBIKER_HEADER_ONLY==="1")return;
  for(const width of [320,390,1330]){
   reset();const page=await pageFor(width);
   assert(await page.getByRole("heading",{name:"Tu taller hoy"}).isVisible());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), JSON.stringify(await page.evaluate(()=>[...document.querySelectorAll("body *")].map(node=>[node.id||node.className,node.getBoundingClientRect().right,node.getBoundingClientRect().width]).filter(([,right,width])=>width&&right>innerWidth).slice(0,24))));
   if(width<700){
    assert(await page.locator(".mobile-quick").isVisible());
    await page.locator("#menu-toggle").click();assert(await page.locator(".nav").isVisible());
    await page.locator('.nav [data-view=ordenes]').click();
   }else await page.locator('.nav [data-view=ordenes]').click();
   await page.locator("#order-search").fill("abc12d");assert(await page.getByText("OT-001",{exact:false}).first().isVisible());
   await page.locator("#order-search").fill("no existe");assert(await page.getByText("No hay órdenes que coincidan con los filtros.").isVisible());
   await page.locator("#order-search").clear();
   await page.locator("[data-order-payment]").click();
   assert(await page.locator("#payment-amount").isVisible());
   await page.locator("#payment-amount").fill("30000");await page.locator("#payment-method").selectOption("Transferencia");
   await page.getByRole("button",{name:"Guardar abono"}).click();
   const order=(await snapshot(page)).ordenes[0];
   assert.equal(order.estado,"Entregada");assert.equal(order.entregada,original.ordenes[0].entregada);assert.equal(order.pagos[1].valor,30000);
   assert.equal(await page.getByRole("button",{name:"Instalar app",exact:true}).count(),0);
   await page.setViewportSize({width,height:537});
   await page.locator("#profile-open").click();assert(await page.locator("#profile-account-tab").isVisible());
   await page.locator("#profile-admin-tab").click();
   assert(await page.locator("#admin-management").isVisible());
   assert(await page.evaluate(()=>{
     const box = s => document.querySelector(s).getBoundingClientRect();
     const bar = box(".profile-tabs"), account = box("#profile-account-tab"), admin = box("#profile-admin-tab"), section = box("#admin-management");
     return account.right <= admin.left && Math.max(account.bottom,admin.bottom) <= bar.bottom && bar.bottom <= section.top && box(".profile-card").width <= innerWidth;
   }));
   await page.locator("#profile-account-tab").click();
   assert(await page.locator("#profile-account-section").isVisible());
   await page.keyboard.press("Escape");assert(await page.locator("#profile-panel").isHidden());
   assert.deepEqual(page.errors,[]);await page.close();console.log("Responsive + búsqueda + abono + perfil",width,"OK");
  }

  reset();
  const page=await pageFor(1330);
  await page.locator('.nav [data-view=repuestos]').click();await page.locator("[data-edit-part]").click();
  assert.equal(await page.locator("#modal-title").textContent(),"Editar repuesto");
  await page.locator("#field-precio").fill("25050");await page.getByRole("button",{name:"Guardar cambios"}).click();
  let part=(await snapshot(page)).partes;assert.equal(part.length,1);assert.equal(part[0].stock,6);assert.equal(part[0].precio,25050);
  await page.locator('.nav [data-view=inicio]').click();await page.locator('#v-inicio [data-new=cotizacion]').click();
  await page.locator("#apply-template").click();assert.equal(await page.locator(".line-row").count(),1);
  await page.locator("#quote-template").selectOption("0");await page.locator("#apply-template").click();
  assert.equal(await page.locator(".line-row").count(),1);assert.equal(await page.locator('.line-row [name=concepto]').inputValue(),"Lubricación QA");
  assert(await page.locator('.line-row [name=valor]').evaluate(e=>e.checkValidity()));
  await page.keyboard.press("Escape");
  await page.locator('.nav [data-view=finanzas]').click();
  await page.locator("[data-backup]").click();
  await page.locator("#import-backup").setInputFiles({name:"incompleto.json",mimeType:"application/json",buffer:Buffer.from('{"motos":[]}')});
  await page.waitForFunction(()=>document.getElementById("backup-status").textContent.includes("incompleta"));
  const newer=structuredClone(original);newer.serviciosFrecuentes[0].nombre="Plantilla restaurada";
  await page.locator("#import-backup").setInputFiles({name:"valido.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(newer))});
  await page.locator("#backup-preview").waitFor({state:"visible"});
  await page.getByRole("button",{name:"Restaurar datos compartidos"}).click();
  assert.match(await page.locator("#backup-status").textContent(),/Descarga una copia/);
  const download=page.waitForEvent("download");await page.locator("#export-backup").click();await download;
  page.once("dialog",d=>d.accept());
  await page.getByRole("button",{name:"Restaurar datos compartidos"}).click();
  await page.locator("#bg").waitFor({state:"hidden"});
  assert.equal(store.payload.serviciosFrecuentes[0].nombre,"Plantilla restaurada");
  assert.deepEqual(page.errors,[]);await page.close();
  console.log("Editar repuesto + plantilla + respaldo seguro OK");

  reset();
  const intake=await pageFor(390);
  await intake.locator("#menu-toggle").click();
  await intake.locator('.nav [data-view=agenda]').click();
  await intake.locator("[data-new-appointment]").click();
  await intake.locator("#appointment-bike").selectOption("m1");
  await intake.locator("#appointment-reason").fill("Diagnóstico de prueba");
  await intake.locator("#form .actions button").last().click();
  const appointment=(await snapshot(intake)).citas[0];assert(appointment);
  await intake.locator("[data-reschedule]").click();
  await intake.locator("#appointment-time").fill("11:45");
  await intake.locator("#form .actions button").last().click();
  assert.equal((await snapshot(intake)).citas[0].hora,"11:45");
  await intake.locator("[data-receive-appointment]").click();
  assert.equal(await intake.locator("#receive-reason").inputValue(),"Diagnóstico de prueba");
  for(const item of await intake.locator(".intake-checklist select").all())await item.selectOption({index:1});
  await intake.locator('[name=aceptacion]').check();
  await intake.locator("#form .actions button").last().click();
  await intake.locator("#bg").waitFor({state:"hidden"});
  let records=await snapshot(intake);
  const newOrder=records.ordenes.find(row=>row.id!=="o1");assert(newOrder);
  if(process.env.JBIKER_PREVIEW_DIR)await intake.screenshot({path:path.join(process.env.JBIKER_PREVIEW_DIR,"01-Diagnostico-en-recepcion.png"),style:"#toast {visibility:hidden}"});
  assert.equal(newOrder.citaId,appointment.id);assert.equal(records.citas[0].estado,"Atendida");
  await intake.locator("[data-order-diagnosis]").click();
  await intake.locator("#diagnosis").fill("Inspección inicial de prueba");
  await intake.locator("#work-done").fill("Revisión propuesta");
  await intake.getByRole("button",{name:"Guardar diagnóstico"}).click();
  await intake.locator("[data-order-quote]").click();
  assert.equal(await intake.locator("#quote-bike").inputValue(),"m1");
  await intake.locator('[name=concepto]').fill("Mano de obra QA");await intake.locator('[name=valor]').fill("25050");
  await intake.locator("#form .actions button").last().click();
  await intake.locator("#bg").waitFor({state:"hidden"});
  records=await snapshot(intake);
  const linked=records.ordenes.find(row=>row.id===newOrder.id);
  assert.equal(linked.estado,"Esperando aprobación");
  assert.equal(records.cotizaciones.find(q=>q.id===linked.cotizacionId).ordenId,linked.id);
  const mobileNav=async view=>{
    await intake.locator("#menu-toggle").click();
    await intake.locator('.nav [data-view='+view+']').click();
  };
  const stateOf=async()=> (await snapshot(intake)).ordenes.find(row=>row.id===newOrder.id);
  await mobileNav("cotizaciones");
  const quoteDetails=intake.locator('details[data-quote-id="'+linked.cotizacionId+'"]');
  await quoteDetails.locator("summary").click();
  await quoteDetails.locator("[data-status]").selectOption("Aprobada");
  await intake.locator("#approval-medium").selectOption("WhatsApp");
  await intake.getByRole("button",{name:"Confirmar aprobación"}).click();
  assert.equal((await stateOf()).estado,"Autorizada");
  if(process.env.JBIKER_PREVIEW_DIR){
    await mobileNav("ordenes");
    await intake.screenshot({path:path.join(process.env.JBIKER_PREVIEW_DIR,"02-Orden-autorizada.png"),style:"#toast {visibility:hidden}"});
  }
  await mobileNav("ordenes");
  const orderCard=()=>intake.locator(".order-card").filter({hasText:newOrder.num});
  await orderCard().locator('[data-order-state="En reparación"]').click();
  await orderCard().locator("[data-work-timer]").click();
  assert((await stateOf()).trabajoIniciado);
  await orderCard().locator('[data-order-state="Esperando repuesto"]').click();
  assert.equal((await stateOf()).estado,"Esperando repuesto");
  assert.equal((await stateOf()).trabajoIniciado,undefined);
  assert.equal(await orderCard().locator("[data-work-timer]").count(),0);
  assert(await orderCard().getByText("Tiempo pausado",{exact:true}).isVisible());
  await orderCard().locator('[data-order-state="En reparación"]').click();
  assert.equal(await orderCard().locator('[data-order-state="Lista para entregar"]').count(),0);
  assert.equal((await stateOf()).estado,"En reparación");
  await orderCard().locator("[data-order-diagnosis]").click();
  await intake.locator("#diagnosis").fill("Validación QA: filtro sucio.");
  await intake.locator("#work-done").fill("Limpieza y reemplazo.");
  await intake.locator("#form .actions button").last().click();
  await orderCard().locator("[data-used-part]").click();
  await intake.locator("#used-part").selectOption("p1");
  await intake.locator("#used-qty").fill("7");
  await intake.locator("#form .actions button").last().click();
  assert.equal((await snapshot(intake)).partes[0].stock,6);
  await intake.locator("#used-qty").fill("2");
  await intake.locator("#form .actions button").last().click();
  assert.equal((await snapshot(intake)).partes[0].stock,4);
  intake.once("dialog",d=>d.accept());
  await orderCard().locator('[data-order-state="Lista para entregar"]').click();
  await orderCard().locator("[data-deliver-order]").click();
  await intake.locator("#pay-value").fill("10000");
  await intake.locator("#pay-method").selectOption("Efectivo");
  await intake.locator("#form .actions button").last().click();
  const partial=await stateOf();
  assert.equal(partial.estado,"Entregada");
  assert.equal(partial.pagos[0].valor,10000);
  await orderCard().locator("[data-order-payment]").click();
  assert.equal(await intake.locator("#payment-amount").getAttribute("max"),"15050");
  await intake.locator("#payment-amount").fill("15050");
  await intake.locator("#payment-method").selectOption("Transferencia");
  await intake.locator("#form .actions button").last().click();
  assert.equal((await stateOf()).entregada,partial.entregada);
  assert.equal((await stateOf()).pagos.reduce((sum,item)=>sum+item.valor,0),25050);
  assert.equal(await orderCard().locator("[data-order-payment]").count(),0);
  await intake.waitForFunction(()=>document.getElementById("cloud-status").textContent==="Sincronizado");
  await intake.reload();await intake.locator("#app-shell").waitFor({state:"visible"});
  assert.equal((await stateOf()).pagos.length,2);
  console.log("NUEVO PASA: aprobación → pausa por repuesto → diagnóstico → stock → entrega parcial → abono final → recarga.");
  await mobileNav("finanzas");
  await intake.locator('[data-finance-filter=type]').selectOption("Pago recibido");
  assert(await intake.getByText("Pago recibido",{exact:true}).last().isVisible());
  const csvDownload=intake.waitForEvent("download");
  await intake.locator("[data-export-csv]").click();
  const csv=fs.readFileSync(await (await csvDownload).path(),"utf8");
  assert(csv.includes('"Pago recibido"')&&csv.includes("20000")&&csv.includes("15050")&&csv.includes("10000"));
  assert.deepEqual(intake.errors,[]);await intake.close();
  console.log("Agenda → recepción → cotización vinculada + Caja/CSV en móvil OK");

  // Edge cases from the intake-to-delivery audit. All accounts and assets are simulated.
  reset(); const edges=await pageFor(1280);
  const goEdge=async view=>edges.locator('.nav [data-view='+view+']').click();
  const local=()=>snapshot(edges);
  const getOrder=async id=>(await local()).ordenes.find(o=>o.id===id);
  const orderLoc=num=>edges.locator(".order-card").filter({hasText:num});
  const submit=()=>edges.locator("#form .actions button").last().click();
  const intakeOpen=()=>edges.locator("#v-ordenes [data-receive]").first().click();
  const quoteDecision=async (id,status)=>{
    const q=edges.locator('details[data-quote-id="'+id+'"]');
    if((await q.getAttribute('open'))===null)await q.locator('summary').click();
    await q.locator('[data-status]').selectOption(status);
    if(status==="Aprobada"){
      await edges.locator("#approval-medium").selectOption("WhatsApp");
      await edges.getByRole("button",{name:"Confirmar aprobación"}).click();
    }
  };
  async function freshReception(reason){
    await intakeOpen();await edges.locator("#receive-bike").selectOption("m1");
    await edges.locator("#receive-reason").fill(reason);
    await edges.locator('[name=aceptacion]').check();
    assert.equal(await edges.locator(".intake-checklist select").first().inputValue(),"");
    await submit();
    assert(await edges.locator("#bg").isVisible(),"untouched inspections cannot submit");
    for(const input of await edges.locator(".intake-checklist select").all())await input.selectOption({index:1});
    await submit();await edges.locator("#bg").waitFor({state:"hidden"});
    return (await local()).ordenes.at(-1);
  }
  async function diagnostic(card,early){
    await card.locator("[data-order-diagnosis]").click();
    await edges.locator("#diagnosis").fill(early?"Inspección de ingreso":"Inspección final");
    await edges.locator("#work-done").fill(early?"Trabajo sugerido":"Trabajo terminado");
    await submit();
  }
  async function newQuote(order,amount){
    const c=orderLoc(order.num);
    assert.equal(await c.locator("[data-order-quote]").count(),0);
    await diagnostic(c,true);
    assert.equal((await getOrder(order.id)).trabajoPropuesto,"Trabajo sugerido");
    assert.equal((await getOrder(order.id)).trabajo,undefined);
    await c.locator("[data-order-quote]").click();
    await edges.locator("[name=concepto]").fill("Revisión y mano de obra QA");
    await edges.locator("[name=valor]").fill(String(amount));await submit();
    return (await getOrder(order.id)).cotizacionId;
  }

  await goEdge("ordenes");
  const first=await freshReception("Recepción y rechazo");
  await intakeOpen();await edges.locator("#receive-bike").selectOption("m1");
  assert.match(await edges.locator("#open-intake-warning").textContent(),/OT-/);
  assert(await edges.locator("#form .actions button").last().isDisabled());
  await edges.locator("#view-open-intake").click();
  assert.equal((await local()).ordenes.length,2);
  assert(await orderLoc(first.num).isVisible());
  const qFirst=await newQuote(first,100000);
  await goEdge("cotizaciones");await quoteDecision(qFirst,"Rechazada");
  assert.equal(await edges.locator("#n-receivable").textContent().then(s=>s.replace(/\D/g,'')),"80000");
  await goEdge("ordenes");await orderLoc(first.num).locator("[data-return-order]").click();
  await edges.locator("#return-reason").fill("Cliente rechazó la cotización de prueba.");
  await edges.locator("[name=confirmada]").check();await submit();
  assert.equal((await getOrder(first.id)).estado,"Devuelta sin reparación");
  assert.equal((await getOrder(first.id)).pagos.length,0);
  assert.equal((await getOrder(first.id)).devolucion.motivo,"Cliente rechazó la cotización de prueba.");
  const second=await freshReception("Segunda visita de la misma moto");
  assert.notEqual(first.id,second.id);
  await diagnostic(orderLoc(second.num),true);
  await goEdge("cotizaciones");await edges.locator("#v-cotizaciones [data-new=cotizacion]").click();
  await edges.locator("#quote-bike").selectOption("m1");
  await edges.locator("[name=concepto]").fill("Cotización externa en recepción abierta");
  await edges.locator("[name=valor]").fill("100000");await submit();
  const external=(await local()).cotizaciones.at(-1);
  await quoteDecision(external.id,"Aprobada");
  const panel=edges.locator('details[data-quote-id="'+external.id+'"]');
  await panel.locator("summary").click();
  await panel.getByRole("button",{name:"Vincular a orden abierta"}).click();
  assert.equal((await local()).ordenes.length,3,"standalone quote must link, not duplicate");
  assert.equal((await getOrder(second.id)).cotizacionId,external.id);
  assert.equal((await getOrder(second.id)).estado,"Autorizada");
  let card=orderLoc(second.num);
  await card.locator('[data-order-state="En reparación"]').click();await diagnostic(card,false);
  edges.once("dialog",d=>d.accept());
  await card.locator('[data-order-state="Lista para entregar"]').click();
  async function extraPending(previous=100000){
    await goEdge("cotizaciones");
    if((await panel.getAttribute("open"))===null)await panel.locator("summary").click();
    await panel.locator('[data-extra]').click();
    await edges.locator('#extra-concepto').fill('Adicional de prueba');
    await edges.locator('#extra-valor').fill('20000');await submit();
    assert.equal((await getOrder(second.id)).estado,"Esperando aprobación");
    const quote=(await local()).cotizaciones.find(q=>q.id===external.id);
    assert.equal(quote.revisionAdicional.totalAnterior,previous);
    assert.equal(await edges.locator("#n-receivable").textContent().then(s=>s.replace(/\D/g,'')),String(80000+previous));
    await goEdge("ordenes");
    assert.equal(await card.locator('[data-deliver-order]').count(),0);
    await card.getByRole("button",{name:"Revisar aprobación"}).click();
    assert(await panel.locator("[data-status]").isVisible());
  }
  await extraPending();
  await quoteDecision(external.id,"Rechazada");
  assert.equal((await getOrder(second.id)).estado,"Lista para entregar");
  assert.equal((await local()).cotizaciones.find(q=>q.id===external.id).adicionales.length,0);
  await extraPending();
  await quoteDecision(external.id,"Aprobada");
  const approved=(await local()).cotizaciones.find(q=>q.id===external.id);
  assert.equal(approved.aprobacion.total,120000);assert.equal(approved.aprobacion.medio,"WhatsApp");
  assert.equal((await getOrder(second.id)).estado,"En reparación","approved extras require verification again");
  await goEdge("ordenes");
  assert.equal((await getOrder(second.id)).trabajosAdicionales.length,1);
  assert.equal(await card.locator('[data-order-state="Lista para entregar"],[data-deliver-order]').count(),0);
  assert(await card.getByRole("button",{name:"Registrar trabajo adicional"}).isVisible());
  const originalWork=(await getOrder(second.id)).trabajo;
  // Add a second approval before filling the first: neither pending item may be lost.
  await extraPending(120000);await quoteDecision(external.id,"Aprobada");
  await edges.waitForFunction(()=>document.getElementById("cloud-status").textContent==="Sincronizado");
  await edges.reload();await edges.locator("#app-shell").waitFor({state:"visible"});await goEdge("ordenes");
  assert.equal((await getOrder(second.id)).trabajosAdicionales.length,2);
  async function completeExtra(note,quotaCase=false){
    await card.getByRole("button",{name:"Registrar trabajo adicional"}).click();
    await edges.locator("#extra-work-note").fill("   ");await submit();
    assert(await edges.locator("#bg").isVisible(),"blank evidence must remain blocked");
    await edges.locator("#extra-work-note").fill(note);
    if(quotaCase){
      await edges.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="jbiker-central"){Storage.prototype.setItem=original;throw new Error("quota QA");}return original.call(this,k,v);};});
      await submit();
      assert(await edges.locator("#bg").isVisible());
      assert.equal(await edges.locator("#extra-work-note").inputValue(),note);
      assert.equal((await getOrder(second.id)).trabajosAdicionales[0].realizado,undefined);
    }
    await submit();await edges.locator("#bg").waitFor({state:"hidden"});
  }
  await completeExtra("Se completó el primer adicional autorizado.",true);
  assert.equal(await card.locator('[data-order-state="Lista para entregar"]').count(),0);
  await completeExtra("Se comprobó el segundo adicional.");
  const completed=await getOrder(second.id);
  assert.equal(completed.trabajo,originalWork);
  assert(completed.trabajosAdicionales.every(t=>t.realizado&&t.fechaRegistro));
  assert.equal(completed.trabajosAdicionales[0].conceptos[0].concepto,"Adicional de prueba");
  edges.once("dialog",d=>d.accept());await card.locator('[data-order-state="Lista para entregar"]').click();
  await card.locator('[data-deliver-order]').click();
  await edges.locator("#pay-value").fill("140000");await edges.locator("#pay-method").selectOption("Efectivo");await submit();
  const done=await getOrder(second.id);
  assert.equal(done.estado,"Entregada");assert.equal(done.totalCerrado,140000);assert.equal(done.pagos[0].valor,140000);
  await intakeOpen();await edges.getByRole("button",{name:"Registrar moto nueva"}).click();
  await edges.locator("#moto-placa").fill("NVA12A");await edges.locator("#moto-marca").fill("Honda");
  await edges.locator("#moto-linea").fill("CB");await edges.locator("#moto-anio").fill("2023");
  await edges.locator("#moto-cliente").fill("Cliente prueba");await edges.locator("#moto-telefono").fill("3000000000");
  await edges.getByRole("button",{name:"Guardar moto"}).click();
  const registered=(await local()).motos.find(m=>m.placa==="NVA12A");
  assert(registered);assert.equal(await edges.locator("#receive-bike").inputValue(),registered.id);
  assert.equal((await local()).ordenes.filter(o=>o.motoId===registered.id).length,0,"the motorcycle form must not create a work order");
  assert.deepEqual(edges.errors,[]);await edges.close();
  console.log("Checklist individual, OT única, devolución sin deuda, enlace de cotización, adicionales aprobados por separado; bloqueo, vacío, cuota, recarga y cobro autorizado OK");

  reset(); const a=await pageFor(1330), b=await pageFor(390);
  await a.evaluate(()=>{data.partes[0].stock=8;save();document.querySelector("#cloud-signout").click();});
  await a.locator("#auth-gate").waitFor({state:"visible"});assert.deepEqual(log.slice(-2),["update","signout"]);assert.equal(store.payload.partes[0].stock,8);
  await b.evaluate(()=>{data.partes[0].precio=30000;save();});
  await b.waitForFunction(()=>document.getElementById("cloud-status").textContent.includes("Conflicto"));
  assert.equal(store.payload.partes[0].precio,10000);assert.equal((await snapshot(b)).partes[0].precio,30000);
  await b.reload();await b.locator("#app-shell").waitFor({state:"visible"});
  assert.match(await b.locator("#cloud-status").textContent(),/Conflicto/);
  assert.equal((await snapshot(b)).partes[0].precio,30000);
  await a.close();await b.close();

  reset();const transient=await pageFor(1330);fail=true;
  await transient.evaluate(()=>{data.partes[0].stock=9;save();document.querySelector("#cloud-signout").click();});
  await transient.waitForFunction(()=>document.getElementById("cloud-status").textContent.includes("Pendiente"));
  assert(!log.includes("signout"));assert.equal((await snapshot(transient)).partes[0].stock,9);
  fail=false;await transient.evaluate(()=>window.dispatchEvent(new Event("online")));
  await transient.waitForFunction(()=>document.getElementById("cloud-status").textContent==="Sincronizado");
  assert.equal(store.payload.partes[0].stock,9);await transient.close();
  console.log("Salida inmediata + conflicto + borrador tras recarga + reintento OK");
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
