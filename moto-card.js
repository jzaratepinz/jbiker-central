/** Motorcycle editor and client-side OCR/PDF417 card reader. */
/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * Extends the motorcycle form with OCR/PDF417 assistance and quote extras.
 * All recognition runs in the browser; users review fields before saving.
 */
(function(){
  // Wrap the shared form so motorcycle records use the extended card-aware editor.
  const originalOpenForm=window.openForm;
  const OCR_CDN="https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";
  const ZXING_CDN="https://unpkg.com/@zxing/browser@0.2.1/umd/zxing-browser.min.js";
  const scriptLoads={};
  /** Loads each optional OCR library once and shares an in-flight request. */
  function loadScript(id,url){
    if(scriptLoads[id])return scriptLoads[id];
    scriptLoads[id]=new Promise((resolve,reject)=>{
      const existing=document.getElementById(id);
      if(existing&&existing.dataset.loaded==="true")return resolve();
      const script=existing||document.createElement("script");
      script.id=id;script.src=url;script.async=true;
      script.onload=()=>{script.dataset.loaded="true";resolve()};
      script.onerror=()=>{script.remove();delete scriptLoads[id];reject(new Error("No se pudo cargar el lector. Vuelve a intentarlo."))};
      if(!existing)document.head.appendChild(script);
    });
    return scriptLoads[id];
  }
  const uppercaseMotoFields = ["placa", "marca", "linea"];
  const uppercaseMotoValue = (field, value) => uppercaseMotoFields.includes(field) ? String(value ?? "").toUpperCase() : value;
  function formatMotoInput(input) {
    const before = input.value, upper = uppercaseMotoValue(input.name, before);
    if (before === upper) return;
    const start = input.selectionStart, end = input.selectionEnd, direction = input.selectionDirection;
    input.value = upper;
    if (start !== null && end !== null) {
      input.setSelectionRange(before.slice(0, start).toUpperCase().length, before.slice(0, end).toUpperCase().length, direction || "none");
    }
  }
  const cardFields=[
    ["cliente","Propietario","text","Nombre que aparece en la tarjeta",true],
    ["telefono","Teléfono del propietario (obligatorio)","tel","Se ingresa manualmente",true],
    ["placa","Placa","text","Placa del vehículo",true],
    ["marca","Marca","text","Marca",true],
    ["linea","Línea / modelo","text","Línea o referencia",true],
    ["anio","Año (MODELO)","number","2023",true],
    ["cilindraje","Cilindraje (CC)","number","150",false],
    ["color","Color","text","Color",false],
    ["clase","Clase de vehículo","text","Motocicleta",false],
    ["servicio","Servicio","text","Particular",false],
    ["combustible","Combustible","text","Gasolina",false],
    ["capacidad","Capacidad","number","2",false],
    ["motor","Número de motor","text","Opcional",false],
    ["chasis","VIN / número de chasis","text","Opcional",false]
  ];
  /** Creates or updates a motorcycle; OCR suggestions remain editable before save. */
  function openMotoForm(motoId,afterSave){
    const existing=motoId?data.motos.find(m=>m.id===motoId):null;
    const bg=document.getElementById("bg"),form=document.getElementById("form"),title=document.getElementById("modal-title");
    title.textContent=existing?"Editar moto":"Registrar moto";form.className="form";
    const fields=cardFields.map(([name,label,type,placeholder,required])=>'<div class="field"><label for="moto-'+name+'">'+label+(required?' <b class="required-mark">*</b>':'')+'</label><input id="moto-'+name+'" name="'+name+'" type="'+type+'" placeholder="'+escapeHtml(placeholder)+'" '+(required?'required aria-required="true" ':'')+(type==="number"?'min="0" step="1" ':'')+(uppercaseMotoFields.includes(name)?'autocapitalize="characters" autocorrect="off" spellcheck="false" ':'')+'></div>').join("");
    form.innerHTML='<section class="card-reader wide" aria-labelledby="card-reader-title"><div><h3 id="card-reader-title">Leer tarjeta de propiedad</h3><p>Adjunta el frente para reconocer los datos de la moto. El reverso es opcional y permite leer el código PDF417.</p></div><div class="card-reader-files"><label class="card-file"><span>Frente de la tarjeta</span><input id="card-front-file" type="file" accept="image/*" capture="environment"></label><label class="card-file"><span>Reverso de la tarjeta (opcional)</span><input id="card-back-file" type="file" accept="image/*" capture="environment"></label></div><div class="reader-controls"><button class="btn light" id="read-card" type="button">Leer tarjeta</button><span id="card-read-status" role="status" aria-live="polite">La foto se procesa en este dispositivo. La primera lectura requiere internet para cargar el lector en español.</span></div><small class="reader-privacy">No se guarda la foto, la huella ni el número de identificación. Solo se guardan los campos de la moto al tocar Guardar.</small></section>'+fields+'<div class="field"><label for="moto-estado">Estado</label><select id="moto-estado" name="estado" required><option>Registrada</option><option>En taller</option></select></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Guardar moto</button></div>';
    if(existing){for(const [key,value] of Object.entries({cliente:existing.cliente,telefono:existing.telefono,placa:existing.placa,marca:existing.marca,linea:existing.linea||existing.modelo,anio:existing.anio||(typeof existing.modelo==="number"?existing.modelo:""),cilindraje:existing.cilindraje||"",color:existing.color||"",clase:existing.clase||"",servicio:existing.servicio||"",combustible:existing.combustible||"",capacidad:existing.capacidad||"",motor:existing.motor||"",chasis:existing.chasis||"",estado:existing.estado||"Registrada"})){if(form.elements.namedItem(key))form.elements.namedItem(key).value=uppercaseMotoValue(key,value ?? "")}}
    for (const name of uppercaseMotoFields) {
      const input = form.elements.namedItem(name);
      input.addEventListener("input", event => { if (!event.isComposing) formatMotoInput(input); });
      input.addEventListener("compositionend", () => formatMotoInput(input));
    }
    bg.classList.add("open");
    document.getElementById("cancel").onclick=closeModal;
    document.getElementById("read-card").onclick=()=>readVehicleCard(form);
    form.onsubmit=e=>{
       e.preventDefault();const d=Object.fromEntries(new FormData(form).entries());
       for (const name of uppercaseMotoFields) d[name] = uppercaseMotoValue(name,d[name]);
       const plate=String(d.placa||"").replace(/[^a-z0-9]/gi,"").toUpperCase();
       const invalid=(field,message)=>{form.elements[field].focus();notify(message);};
       if(!plate||!/^[A-Z0-9 -]+$/i.test(d.placa))return invalid("placa","Escribe una placa con letras o números.");
       if(!d.cliente.trim())return invalid("cliente","Escribe el nombre del propietario.");
       if(!d.marca.trim())return invalid("marca","Escribe la marca de la moto.");
       if(!d.linea.trim())return invalid("linea","Escribe la línea o el modelo.");
       const phone=d.telefono.trim(),digits=phone.replace(/\D/g,"").replace(/^00/,"");
       if(!/^\+?[\d ().-]+$/.test(phone)||digits.length<7||digits.length>15)return invalid("telefono","Escribe un teléfono válido de 7 a 15 dígitos. Puedes incluir el código de país.");
       d.cliente=d.cliente.trim();d.telefono=phone;
       if(data.motos.some(moto=>moto.id!==motoId&&String(moto.placa||"").replace(/[^a-z0-9]/gi,"").toUpperCase()===plate)){notify("Ya existe una moto registrada con esa placa.");return;}
      const moto={...d,modelo:d.linea,linea:d.linea,anio:Number(d.anio),cilindraje:Number(d.cilindraje),capacidad:Number(d.capacidad)||""};
      const index=existing?data.motos.indexOf(existing):-1,saved={...existing,id:existing?.id||crypto.randomUUID(),...moto};
      if(existing)data.motos[index]=saved;else data.motos.push(saved);
      try{save();}catch{if(existing)data.motos[index]=existing;else data.motos.pop();notify("No se pudo guardar la ficha. Conservamos lo que digitaste.");return;}
      closeModal();render();notify(existing?"Moto actualizada correctamente.":"Moto registrada correctamente.");
      if(typeof afterSave==="function")afterSave(saved);else go("motos");
    };
  }
  window.openForm=function(type,motoId,afterSave){if(type==="moto")return openMotoForm(motoId,afterSave);return originalOpenForm(type,motoId)};
  /** Adds one extra service/part line and returns its quote to pending review. */
  function openAdditionalForm(id){
    const q=data.cotizaciones.find(x=>x.id===id);if(!q)return;
    const linkedOrder=data.ordenes?.find(order=>order.cotizacionId===q.id||order.id===q.ordenId);
    if(q.estado==="Entregada"||["Entregada","Devuelta sin reparación"].includes(linkedOrder?.estado)){notify("La moto ya fue entregada. No se pueden añadir trabajos a esta orden.");return;}
    const bg=document.getElementById("bg"),form=document.getElementById("form"),title=document.getElementById("modal-title");title.textContent="Agregar adicional a "+q.num;form.className="form";
    form.innerHTML='<div class="field wide"><label for="extra-concepto">Trabajo o repuesto adicional</label><input id="extra-concepto" required maxlength="120" placeholder="Describe el trabajo o repuesto"></div><div class="field"><label for="extra-cantidad">Cantidad</label><input id="extra-cantidad" type="number" min="1" step="1" value="1" required></div><div class="field"><label for="extra-valor">Valor unitario (COP)</label><input id="extra-valor" type="number" min="0" step="1" required></div><div class="field wide"><small>El adicional se suma al total y quedará identificado en el PDF. La cotización vuelve a Pendiente para compartir la actualización con el cliente.</small></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Guardar adicional</button></div>';
    bg.classList.add("open");document.getElementById("cancel").onclick=closeModal;
    form.onsubmit=e=>{e.preventDefault();const concepto=document.getElementById("extra-concepto").value.trim(),cantidad=Number(document.getElementById("extra-cantidad").value),valor=Number(document.getElementById("extra-valor").value);if(!concepto||cantidad<1||valor<0)return;const before=structuredClone(data);window.JBIKER_PREPARE_EXTRA(q);q.adicionales=q.adicionales||[];q.adicionales.push({concepto,cantidad,valor,fecha:businessDate()});q.estado="Pendiente";try{save();}catch{data=before;render();notify("No se pudo guardar el adicional.");return;}closeModal();render();notify("Adicional agregado. Espera la aprobación antes de cobrar.")};
  }
  document.addEventListener("click",e=>{const extra=e.target.closest("[data-extra]");if(extra)openAdditionalForm(extra.dataset.extra);});
  /** Normalizes OCR output so Spanish labels and values are easier to match. */
  function normalizeText(text){return String(text||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[|]/g,"I").replace(/[\t\r]+/g," ").replace(/\s+/g," ").trim()}
  const cardLabels=["PROPIETARIO","IDENTIFICACION","PLACA","MARCA","LINEA","MODELO","CILINDRADA","COLOR","CLASE DE VEHICULO","TIPO CARROCERIA","COMBUSTIBLE","CAPACIDAD","NUMERO DE MOTOR","NUMERO DE SERIE","VIN","SERVICIO","REG","RESTRICCION MOVILIDAD","DECLARACION IMPORTACION","FECHA MATRICULA","FECHA VENCIMIENTO","PUERTAS","BLINDAJE","POTENCIA HP"];
  /** Extracts the text following a card label up to the next known label. */
  function extractSection(text,label){
    const start=new RegExp("\\b"+label+"\\b","i").exec(text);if(!start)return "";
    let tail=text.slice(start.index+start[0].length);let end=tail.length;
    for(const next of cardLabels){if(next===label)continue;const m=new RegExp("\\b"+next+"\\b","i").exec(tail);if(m&&m.index<end)end=m.index}
    return tail.slice(0,Math.min(end,90)).replace(/^[\s:#.,;–—-]+/,"").trim();
  }
  /** Keeps the requested leading words when parsing a field value. */
  function firstWords(value,count){return String(value||"").trim().split(/\s+/).filter(Boolean).slice(0,count).join(" ").replace(/[.,;:]+$/g,"")}
  /** Maps OCR/PDF417 text into fields used by the motorcycle form. */
  function parseCardFields(text){
    const clean=normalizeText(text),out={};
    const take=(key,label,maxWords)=>{let s=extractSection(clean,label);if(key==="cliente")s=s.replace(/^(?:APELLIDO\w*\s*(?:\(\s*S\s*\))?\s*Y\s*NOMBRE\w*\s*(?:\(\s*S\s*\))?\s*)/,"");out[key]=firstWords(s,maxWords)};
    take("placa","PLACA",1);take("marca","MARCA",2);take("linea","LINEA",4);
    let year=extractSection(clean,"MODELO").match(/\b(?:19|20)\d{2}\b/);if(year)out.anio=year[0];
    let cc=extractSection(clean,"CILINDRADA").match(/\b\d{2,4}\b/);if(cc)out.cilindraje=cc[0];
    take("color","COLOR",2);take("clase","CLASE\\s+DE\\s+VEHICULO",3);take("servicio","SERVICIO",2);take("combustible","COMBUSTIBLE",2);
    let capacity=extractSection(clean,"CAPACIDAD").match(/\b\d{1,2}\b/);if(capacity)out.capacidad=capacity[0];
    let owner=extractSection(clean,"PROPIETARIO").replace(/^(?:APELLIDO\w*\s*(?:\(\s*S\s*\))?\s*Y\s*NOMBRE\w*\s*(?:\(\s*S\s*\))?\s*)/,"");owner=firstWords(owner,7);if(owner.length>4)out.cliente=owner;
    let motor=extractSection(clean,"NUMERO\s+DE\s+MOTOR").match(/[A-Z0-9-]{5,24}/);if(motor)out.motor=motor[0];
    let chassis=extractSection(clean,"VIN").match(/[A-Z0-9-]{10,24}/)||extractSection(clean,"NUMERO\s+DE\s+CHASIS").match(/[A-Z0-9-]{10,24}/)||extractSection(clean,"NUMERO\s+DE\s+SERIE").match(/[A-Z0-9-]{10,24}/);if(chassis)out.chasis=chassis[0];
    Object.keys(out).forEach(k=>{if(!out[k])delete out[k]});return out;
  }
  /** Converts a photo into a normalized canvas, optionally cropping to card shape. */
  async function loadImageCanvas(file,cropCard=true){
    const bitmap=await createImageBitmap(file),aspect=1.55;
    let left=0,top=0,width=bitmap.width,height=bitmap.height;
    if(cropCard){width=Math.min(bitmap.width*.98,bitmap.height*.98*aspect);height=width/aspect;left=Math.max(0,(bitmap.width-width)/2);const centerY=bitmap.height*.52;top=Math.max(0,Math.min(bitmap.height-height,centerY-height/2))}
    const scale=Math.min(2,2600/Math.max(width,height));
    const canvas=document.createElement("canvas");canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.filter="grayscale(1) contrast(1.28) brightness(1.02)";ctx.drawImage(bitmap,left,top,width,height,0,0,canvas.width,canvas.height);bitmap.close();return canvas;
  }
  /** Crops a horizontal card region for a focused barcode pass. */
  function cardStrip(source,topRatio,bottomRatio){const c=document.createElement("canvas"),y=Math.round(source.height*topRatio),h=Math.max(1,Math.round(source.height*(bottomRatio-topRatio)));c.width=source.width;c.height=h;c.getContext("2d").drawImage(source,0,y,source.width,h,0,0,c.width,c.height);return c}
  /** Rotates an image variant to handle sideways reverse-side photos. */
  function rotateCanvas(source,angle){if(!angle)return source;const c=document.createElement("canvas"),ctx=c.getContext("2d");c.width=source.height;c.height=source.width;ctx.translate(c.width/2,c.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(source,-source.width/2,-source.height/2);return c}
  /** Creates a high-contrast black/white image variant for barcode decoding. */
  function thresholdCanvas(source,threshold=172){const c=document.createElement("canvas");c.width=source.width;c.height=source.height;const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(source,0,0);const image=ctx.getImageData(0,0,c.width,c.height),d=image.data;for(let i=0;i<d.length;i+=4){const v=(d[i]*299+d[i+1]*587+d[i+2]*114)/1000,g=v<threshold?0:255;d[i]=d[i+1]=d[i+2]=g}ctx.putImageData(image,0,0);return c}
  /** Updates the accessible progress and result message for card reading. */
  function setReadStatus(form,message){const el=form.querySelector("#card-read-status");if(el)el.textContent=message}
  /** Tries several image variants to decode the reverse-side PDF417 barcode. */
  async function readPdf417(file){
    if(!file)return "";
    await loadScript("zxing-browser-script",ZXING_CDN);
    let lib=window.ZXingBrowser||window.ZXing;if(!lib?.BrowserPDF417Reader){try{lib=await import("https://cdn.jsdelivr.net/npm/@zxing/browser@0.2.1/+esm")}catch(error){throw new Error("PDF417_LIBRARY_"+(error?.name||"ERROR"))}}if(!lib?.BrowserPDF417Reader)throw new Error("PDF417_LIBRARY_EXPORT_MISSING");
    const reader=new lib.BrowserPDF417Reader(),card=await loadImageCanvas(file),barcode=cardStrip(card,.36,.86),binary=thresholdCanvas(barcode),variants=[barcode,binary,thresholdCanvas(barcode,195),rotateCanvas(barcode,90),rotateCanvas(binary,90),rotateCanvas(barcode,270)];
    try{let reason="NotFoundException";for(const canvas of variants){try{const result=await reader.decodeFromCanvas(canvas);const value=result&&typeof result.getText==="function"?result.getText():String(result?.text||"");if(value)return value}catch(error){reason=error?.name||reason}}throw new Error("PDF417_DECODE_"+reason)}
    finally{reader.reset&&reader.reset()}
  }
  /** Reads attached card photos locally and fills only recognized form fields. */
  async function readVehicleCard(form){
    const front=form.querySelector("#card-front-file").files[0],back=form.querySelector("#card-back-file").files[0];
    if(!front&&!back){setReadStatus(form,"Adjunta al menos una foto de la tarjeta.");return}
    for(const file of [front,back].filter(Boolean)){if(!file.type.startsWith("image/")){setReadStatus(form,"Elige imágenes JPG, PNG o HEIC.");return}if(file.size>20*1024*1024){setReadStatus(form,"La imagen supera 20 MB. Elige una foto más pequeña.");return}}
    const button=form.querySelector("#read-card");button.disabled=true;const chunks=[];let barcodeRead=false,barcodeIssue="",worker=null;
    try{
      setReadStatus(form,"Cargando lector en español. La imagen permanece en este dispositivo…");
      await loadScript("tesseract-script","https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js");
      if(!window.Tesseract?.createWorker)throw new Error("No se pudo iniciar el lector de texto");
      worker=await window.Tesseract.createWorker("spa",1,{logger:m=>{if(m.status==="recognizing text")setReadStatus(form,"Leyendo tarjeta… "+Math.round((m.progress||0)*100)+"%")}});
      await worker.setParameters({tessedit_pageseg_mode:"11",preserve_interword_spaces:"1"});
      for(const [label,file] of [["frente",front],["reverso",back]])if(file){setReadStatus(form,"Leyendo "+label+" de la tarjeta…");const canvas=await loadImageCanvas(file);await worker.setParameters({tessedit_pageseg_mode:"6",preserve_interword_spaces:"1"});const whole=await worker.recognize(canvas);chunks.push(whole.data.text||"");if(label==="frente"){const original=await loadImageCanvas(file,false);await worker.setParameters({tessedit_pageseg_mode:"11"});const fullPhoto=await worker.recognize(original);chunks.push(fullPhoto.data.text||"");for(const [a,b] of [[.20,.48],[.37,.73],[.62,.99]]){await worker.setParameters({tessedit_pageseg_mode:"6"});const strip=await worker.recognize(cardStrip(canvas,a,b));chunks.push(strip.data.text||"")}}}
      if(back){try{const payload=await readPdf417(back);barcodeRead=!!payload;chunks.push(payload);/* El contenido se usa solo para extraer campos y luego se descarta. */}catch(error){barcodeRead=false;barcodeIssue=error?.message||"PDF417_ERROR"}}
      const detected=parseCardFields(chunks.join("\n"));let count=0;
      for(const [key,value] of Object.entries(detected)){const input=form.elements.namedItem(key);if(input&&value){input.value=uppercaseMotoValue(key,value);count++}}
      const missing=cardFields.filter(([key,,, ,required])=>required&&!String(form.elements.namedItem(key)?.value||"").trim()).map(([,label])=>label.replace(/ \(obligatorio\)/i,""));
      if(worker){await worker.terminate();worker=null}
      const codeText=barcodeRead?" Se leyó el código PDF417 del reverso.":(back?(barcodeIssue.startsWith("PDF417_LIBRARY")?" El lector PDF417 no está disponible en este navegador.":" No se detectó el PDF417 con claridad. Prueba una foto enfocada y sin reflejo."):"");
      setReadStatus(form,count?"Se precargaron "+count+" campos. Revísalos; completa los obligatorios que faltan: "+(missing.join(", ")||"ninguno")+"."+codeText:"No se reconocieron campos con claridad. Prueba una foto frontal, recta y con buena luz."+codeText);
    }catch(error){setReadStatus(form,"No se pudo cargar el lector. Revisa la conexión y vuelve a intentarlo; también puedes llenar los campos manualmente.");if(worker)await worker.terminate().catch(()=>{})}
    finally{button.disabled=false}
  }
})();
