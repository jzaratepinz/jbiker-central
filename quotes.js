/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * quotes.js — application quotes module.
 */

const baseOpenForm=openForm;
openForm=function(type, ...args){if(type!=="cotizacion"){return baseOpenForm(type, ...args)}
const context=args[0];
 const bg=document.getElementById("bg"),form=document.getElementById("form"),title=document.getElementById("modal-title");title.textContent="Nueva cotización";form.className="form";
const opts=data.motos.map(m=>'<option value="'+escapeHtml(m.id)+'">'+escapeHtml(m.placa+" · "+m.marca+" "+m.modelo)+'</option>').join("");
form.innerHTML='<div class="field wide"><label>Moto</label><select name="moto" id="quote-bike" required><option value="">Selecciona la moto</option>'+opts+'</select></div><div class="field"><label>Cliente</label><input name="cliente" id="quote-client" placeholder="Nombre del cliente" required></div><div class="field"><label>Teléfono</label><input name="telefono" id="quote-phone" type="tel" placeholder="300 000 0000"></div><div class="field wide"><label>Servicios y repuestos</label><div class="field"><label for="quote-template">Servicio frecuente</label><select id="quote-template"><option value="">Selecciona una plantilla</option>'+data.serviciosFrecuentes.map((item,i)=>'<option value="'+i+'">'+escapeHtml(item.nombre)+'</option>').join('')+'</select></div><button type="button" class="btn light" id="apply-template">Agregar plantilla</button><small>Plantilla sugerida; confirma cantidades y precios antes de enviar.</small><div id="quote-lines"></div><button type="button" class="btn light" id="add-line">＋ Añadir concepto</button></div><div class="field wide"><label>Nota para el cliente</label><input name="nota" placeholder="Vigencia, observaciones o tiempo estimado"></div><div class="quote-total wide"><span>Total de la cotización</span><strong id="quote-total">$0</strong></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Crear cotización</button></div>';
const host=document.getElementById("quote-lines");
/** Recalculates the quote estimate from its current line items. */
function update(){let sum=0;host.querySelectorAll(".line-row").forEach(r=>sum+=(Number(r.querySelector('[name="cantidad"]').value)||0)*(Number(r.querySelector('[name="valor"]').value)||0));document.getElementById("quote-total").textContent=cash(sum)}
/** Adds one editable service/part row to the quote form. */
function addLine(item={}){const row=document.createElement("div");row.className="line-row";row.innerHTML='<input class="concept" name="concepto" placeholder="Servicio o repuesto" value="'+escapeHtml(item.concepto||'')+'" required><select name="tipo" aria-label="Tipo de concepto"><option value="mano_obra" '+(item.tipo!=="repuesto"?"selected":"")+'>Mano de obra</option><option value="repuesto" '+(item.tipo==="repuesto"?"selected":"")+'>Repuesto</option></select><input name="cantidad" type="number" min="1" step="1" value="'+escapeHtml(item.cantidad||1)+'" aria-label="Cantidad" required><input name="valor" type="number" min="0" step="1" placeholder="Valor unitario" aria-label="Valor unitario" value="'+escapeHtml(item.valor ?? '')+'" required><button type="button" class="remove-line" aria-label="Quitar concepto">×</button>';host.appendChild(row);row.addEventListener("input",update);row.querySelector(".remove-line").onclick=()=>{row.remove();update()}}
addLine();document.getElementById("add-line").onclick=()=>addLine();document.getElementById("apply-template").onclick=()=>{const selected=document.getElementById("quote-template").value;const template=selected===""?null:data.serviciosFrecuentes[Number(selected)];if(!Array.isArray(template?.conceptos)||!template.conceptos.length){notify("Selecciona un servicio frecuente con conceptos.");return}for(const row of host.querySelectorAll(".line-row")){if(!row.querySelector('[name="concepto"]').value.trim()&&!row.querySelector('[name="valor"]').value)row.remove()}template.conceptos.forEach(addLine);update()};document.getElementById("quote-bike").onchange=e=>{const m=getMoto(e.target.value);if(m){document.getElementById("quote-client").value=m.cliente;document.getElementById("quote-phone").value=m.telefono||""}};
 if(context?.motoId){
   const bike=getMoto(context.motoId), select=document.getElementById("quote-bike");
   if(!bike){notify("La moto no está disponible.");return}
   select.value=bike.id;
   for(const option of select.options)option.disabled=option.value!==bike.id;
   document.getElementById("quote-client").value=context.cliente || bike.cliente || "";
   document.getElementById("quote-phone").value=context.telefono || bike.telefono || "";
 }
 bg.classList.add("open");document.getElementById("cancel").onclick = closeModal;
form.onsubmit=e=>{e.preventDefault();const fd=new FormData(form),lineas=[...host.querySelectorAll(".line-row")].map(r=>({concepto:r.querySelector('[name="concepto"]').value.trim(),cantidad:Number(r.querySelector('[name="cantidad"]').value),valor:Number(r.querySelector('[name="valor"]').value),tipo:r.querySelector('[name="tipo"]').value})).filter(x=>x.concepto),sum=lineas.reduce((a,x)=>a+x.cantidad*x.valor,0);if(!lineas.length||sum<=0){notify("Agrega al menos un concepto con valor.");return}const seq=String(Math.max(0,...data.cotizaciones.map(q=>Number((q.num||"").split("-").pop())||0))+1).padStart(3,"0");const quote={id:crypto.randomUUID(),num:"JB-"+seq,cliente:fd.get("cliente"),telefono:fd.get("telefono"),moto:fd.get("moto"),fecha:businessDate(),detalle:lineas.map(x=>x.concepto).join(", "),lineas,nota:fd.get("nota"),total:sum,estado:"Pendiente"};
 let undoLink;
 try {
   undoLink=context?.linkQuote?.(quote); data.cotizaciones.push(quote); save();
 } catch(error) {
   const index=data.cotizaciones.indexOf(quote); if(index!==-1)data.cotizaciones.splice(index,1);
   undoLink?.();notify(error.message || "No fue posible guardar la cotización.");return;
 }
 closeModal();render();go(context?.linkQuote ? "ordenes" : "cotizaciones");notify("Cotización JB-"+seq+" creada.")};
};
/** Displays a short status message in the shared toast component. */
function notify(message){const t=document.getElementById("toast");t.textContent=message;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400)}
function pdfEscape(value){
 const winAnsi={"á":"\\341","é":"\\351","í":"\\355","ó":"\\363","ú":"\\372","Á":"\\301","É":"\\311","Í":"\\315","Ó":"\\323","Ú":"\\332","ñ":"\\361","Ñ":"\\321","ü":"\\374","Ü":"\\334","¿":"\\277","¡":"\\241","€":"\\200","·":"\\267","©":"\\251"," ":"\\240","–":"-","—":"-"};
return String(value??"").replace(/[\r\n]+/g," ").replace(/[\\()]/g,c=>"\\"+c).replace(/[^\x20-\x7E]/g,c=>winAnsi[c]||"?");
}
function wrapPdfText(value,max){const words=String(value??"").split(/\s+/),out=[];let line="";for(const word of words){if((line+" "+word).trim().length>max&&line){out.push(line);line=word}else line=(line+" "+word).trim()}if(line)out.push(line);return out.length?out:[""]}
let quoteLogoJpeg;

/** Converts the transparent project logo to a print-ready white-matted JPEG once per session. */
async function loadQuoteLogoJpeg(){
 if(quoteLogoJpeg)return quoteLogoJpeg;
 quoteLogoJpeg=(async()=>{
  const response=await fetch("./icons/jbiker-logo.png?v=1");
  if(!response.ok)throw new Error("No se pudo cargar el logo de JBiker.");
  const bitmap=await createImageBitmap(await response.blob());
  const canvas=document.createElement("canvas");canvas.width=720;canvas.height=480;
  const context=canvas.getContext("2d");context.fillStyle="#fff";context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.92));
  if(!blob)throw new Error("No se pudo preparar el logo para la factura.");
  return new Uint8Array(await blob.arrayBuffer());
 })().catch(error=>{quoteLogoJpeg=null;throw error;});
 return quoteLogoJpeg;
}

function joinPdfBytes(parts){const size=parts.reduce((sum,part)=>sum+part.length,0),result=new Uint8Array(size);let cursor=0;for(const part of parts){result.set(part,cursor);cursor+=part.length}return result}
const pdfAscii=value=>new TextEncoder().encode(value);

/** Builds a branded multi-page quote PDF locally, including a vector-positioned logo and watermark. */
async function makeQuotePdfFile(q){
const logo=await loadQuoteLogoJpeg(),moto=getMoto(q.moto),items=(Array.isArray(q.lineas)?q.lineas:[{concepto:q.detalle||"Servicio",cantidad:1,valor:Number(q.total)||0}]).concat((q.adicionales||[]).map(l=>({...l,concepto:"Adicional: "+l.concepto}))),pages=[];let ops=[],y=0;
function text(value,x,yy,size,bold){ops.push("BT /F"+(bold?"2":"1")+" "+size+" Tf "+x+" "+yy+" Td ("+pdfEscape(value)+") Tj ET")}
function rule(yy){ops.push("0.91 0.31 0.08 RG 1.1 w 50 "+yy+" m 545 "+yy+" l S 0 0 0 RG")}
function savePage(){text("Copyright © 2026 Jhon Zarate · Desarrollador principal",50,28,7,false);pages.push(ops.join("\n"))}
function tableHeader(){text("Concepto",50,y,9,true);text("Cant.",350,y,9,true);text("V. unitario",395,y,9,true);text("Total",510,y,9,true);y-=9;rule(y);y-=16}
function startPage(continuation){ops=["q /GS1 gs 300 0 0 200 147 315 cm /Logo Do Q"];
 if(!continuation){ops.push("q 130 0 0 86.7 50 744 cm /Logo Do Q");ops.push("0.91 0.31 0.08 rg");text("COTIZACIÓN DE SERVICIO",197,803,12,true);ops.push("0 0 0 rg");text("No. "+q.num,445,803,11,true);rule(739);text("Cliente: "+q.cliente,50,720,11,true);text("Teléfono: "+(q.telefono||moto?.telefono||"—"),315,720,10,false);text("Moto: "+((moto?.marca||"")+" "+(moto?.modelo||"")),50,700,10,false);text("Placa: "+(moto?.placa||"—"),315,700,10,false);text("Fecha: "+date(q.fecha),50,680,10,false);text("Estado: "+(q.estado||"Pendiente"),315,680,10,true);text("Detalle del trabajo",50,651,13,true);y=631}
 else{text("COTIZACIÓN "+q.num+" · CONTINUACIÓN",50,790,12,true);rule(774);y=752}
 tableHeader()}
startPage(false);
for(const item of items){const lines=wrapPdfText(item.concepto,42),needed=lines.length*12+10;if(y-needed<95){savePage();startPage(true)};for(let i=0;i<lines.length;i++)text(lines[i],50,y-i*12,9,false);text(String(Number(item.cantidad||1)),350,y,9,false);text(cash(item.valor||0),390,y,8,false);text(cash((Number(item.cantidad)||1)*(Number(item.valor||0))),500,y,8,false);y-=needed;rule(y+5)}
if(y<150){savePage();startPage(true)}
y-=4;ops.push("0.91 0.31 0.08 rg");text("TOTAL ESTIMADO",365,y,11,true);text(cash(quoteTotal(q)),470,y,12,true);ops.push("0 0 0 rg");y-=24;if(q.nota){text("Observaciones:",50,y,10,true);y-=14;for(const line of wrapPdfText(q.nota,82)){text(line,50,y,9,false);y-=12}}y-=8;for(const line of wrapPdfText("Cotización sujeta a revisión y aprobación del cliente.",82)){text(line,50,y,9,false);y-=12}savePage();
const objects=[];objects[1]="<< /Type /Catalog /Pages 2 0 R >>";objects[3]="<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";objects[4]="<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
objects[5]=joinPdfBytes([pdfAscii("<< /Type /XObject /Subtype /Image /Width 720 /Height 480 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+logo.length+" >>\nstream\n"),logo,pdfAscii("\nendstream")]);
objects[6]="<< /Type /ExtGState /ca 0.075 /CA 0.075 >>";
const pageIds=pages.map((_,i)=>7+i*2);objects[2]="<< /Type /Pages /Kids ["+pageIds.map(id=>id+" 0 R").join(" ")+"] /Count "+pages.length+" >>";
pages.forEach((content,i)=>{const pageId=pageIds[i],streamId=pageId+1,stream=content+"\n";objects[pageId]="<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Logo 5 0 R >> /ExtGState << /GS1 6 0 R >> >> /Contents "+streamId+" 0 R >>";objects[streamId]="<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream"});
const parts=[pdfAscii("%PDF-1.4\n")],offsets=[0];let length=parts[0].length;for(let i=1;i<objects.length;i++){offsets[i]=length;const head=pdfAscii(i+" 0 obj\n"),body=objects[i] instanceof Uint8Array?objects[i]:pdfAscii(objects[i]),tail=pdfAscii("\nendobj\n");parts.push(head,body,tail);length+=head.length+body.length+tail.length}const xref=length;let trailer="xref\n0 "+objects.length+"\n0000000000 65535 f \n";for(let i=1;i<objects.length;i++)trailer+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";trailer+="trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";parts.push(pdfAscii(trailer));
return new File([joinPdfBytes(parts)],"Cotizacion-"+q.num+".pdf",{type:"application/pdf"});
}
async function downloadQuotePdf(id){const q=data.cotizaciones.find(x=>x.id===id);if(!q)return;const file=await makeQuotePdfFile(q),url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
/** Shares the quote PDF via the native share sheet or WhatsApp fallback. */
async function shareQuotePdf(id){
const q=data.cotizaciones.find(x=>x.id===id);if(!q)return;const file=await makeQuotePdfFile(q),moto=getMoto(q.moto),message="Hola "+q.cliente+", te comparto la cotizacion "+q.num+" de J Biker por "+cash(quoteTotal(q))+".";
if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:"Cotizacion "+q.num,text:message});notify("Elige WhatsApp en el menu para enviar el PDF.");return}catch(error){if(error&&error.name==="AbortError")return}}
const link=document.createElement("a"),downloadUrl=URL.createObjectURL(file);link.href=downloadUrl;link.download=file.name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(downloadUrl),30000);
 const phone=whatsappRecipient(q.telefono||moto?.telefono),chat=phone?"https://wa.me/"+phone+"?text="+encodeURIComponent(message):"https://wa.me/?text="+encodeURIComponent(message);window.open(chat,"_blank","noopener");notify("El PDF se descargó. Adjunta el archivo en WhatsApp y confirma antes de enviarlo.")
}
/** Opens the quote preview and the download/share controls. */
const quoteFileAction=action=>Promise.resolve().then(action).catch(()=>notify("No se pudo preparar el PDF. Revisa la conexión y vuelve a intentarlo."));
function printQuote(id){
const q=data.cotizaciones.find(x=>x.id===id);if(!q)return;const m=getMoto(q.moto),items=(Array.isArray(q.lineas)?q.lineas:[{concepto:q.detalle||"Servicio",cantidad:1,valor:Number(q.total)||0}]).concat((q.adicionales||[]).map(l=>({...l,concepto:"Adicional: "+l.concepto}))),form=document.getElementById("form"),title=document.getElementById("modal-title");if(!q)return;title.textContent="Cotización "+q.num+" · "+(q.estado||"Pendiente");form.className="print-form";
 form.innerHTML='<img class="print-watermark" src="./icons/jbiker-logo.png?v=1" alt="" aria-hidden="true"><div class="print-brand"><img class="print-logo" src="./icons/jbiker-logo.png?v=1" alt="JBiker"><div><b>JBiker Central</b><small>J Biker · Cotización de servicio</small></div></div><div class="print-info"><span><b>Cliente</b>'+escapeHtml(q.cliente)+'</span><span><b>Teléfono</b>'+escapeHtml(q.telefono||m?.telefono||"—")+'</span><span><b>Moto</b>'+escapeHtml((m?.marca||"")+" "+(m?.modelo||""))+'</span><span><b>Placa</b>'+escapeHtml(m?.placa||"—")+'</span><span><b>Número</b>'+escapeHtml(q.num)+'</span><span><b>Fecha</b>'+date(q.fecha)+'</span></div><h3>Detalle del trabajo</h3><div class="table"><table><thead><tr><th>Concepto</th><th>Cantidad</th><th>Valor unitario</th><th>Total</th></tr></thead><tbody>'+items.map(l=>'<tr><td>'+escapeHtml(l.concepto)+'</td><td>'+Number(l.cantidad||1)+'</td><td>'+cash(l.valor||0)+'</td><td>'+cash((l.cantidad||1)*(l.valor||0))+'</td></tr>').join("")+'</tbody></table></div><div class="print-total"><span>Total estimado</span><b>'+cash(quoteTotal(q))+'</b></div>'+(q.nota?'<p class="print-note"><b>Observaciones:</b> '+escapeHtml(q.nota)+'</p>':"")+'<p class="print-note">Cotización sujeta a revisión y aprobación del cliente.</p><footer class="print-footer">Copyright © 2026 Jhon Zarate · Desarrollador principal</footer><div class="actions no-print"><button type="button" class="btn light" id="close-print">Cerrar</button><button type="button" class="btn light" id="do-download">Descargar PDF</button><button type="button" class="btn" id="do-share">Enviar PDF por WhatsApp</button></div>';
document.getElementById("bg").classList.add("open");document.getElementById("close-print").onclick = closeModal;document.getElementById("do-download").onclick=()=>quoteFileAction(()=>downloadQuotePdf(id));document.getElementById("do-share").onclick=()=>quoteFileAction(()=>shareQuotePdf(id))
}
document.addEventListener("click",e=>{const p=e.target.closest("[data-print]");if(p)printQuote(p.dataset.print);const w=e.target.closest("[data-whatsapp]");if(w)quoteFileAction(()=>shareQuotePdf(w.dataset.whatsapp))});
