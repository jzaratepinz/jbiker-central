/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * Workshop lifecycle: reception, quote approval, repair, parts and delivery.
 * This module extends the shared dataset and modal without another storage layer.
 */
(() => {
  data.ordenes = Array.isArray(data.ordenes) ? data.ordenes : [];
  const root = document.getElementById("orders");
  const searchInput = document.getElementById("order-search");
  const modal = document.getElementById("bg");
  const form = document.getElementById("form");
  const title = document.getElementById("modal-title");
  const esc = escapeHtml;
  const bikeName = id => {
    const m = getMoto(id);
    return m ? `${m.placa} · ${m.marca} ${m.modelo}` : "Moto sin registro";
  };
  const findOrder = id => data.ordenes.find(o => o.id === id);
  const linkedQuote = order => data.cotizaciones.find(q => q.id === order.cotizacionId || q.ordenId === order.id);
  const closed=order=>["Entregada","Devuelta sin reparación"].includes(order.estado);
  const activeFor=motoId=>data.ordenes.find(order=>order.motoId===motoId&&!closed(order));
  const authorized=order=>{
    const q=linkedQuote(order);
    return Boolean(q&&q.estado==="Aprobada"&&!q.revisionAdicional);
  };
  const total = order => window.JBIKER_CHARGE_TOTAL(order);
  // Evidence for an approved revision never reuses the original work notes.
  const extraWork=order=>Array.isArray(order.trabajosAdicionales)?order.trabajosAdicionales:[];
  const pendingExtra=order=>extraWork(order).find(item=>!item.realizado?.trim()||!item.fechaRegistro);
  window.JBIKER_EXTRA_PENDING=order=>Boolean(pendingExtra(order));
  const canReturn=order=>!closed(order)&&!order.trabajo?.trim()&&!extraWork(order).some(item=>item.realizado?.trim())&&!order.trabajoIniciado&&!order.tiempoTrabajoMs&&!(order.repuestosUsados||[]).length&&!paid(order);
  function showOrder(order){
    closeModal();go("ordenes");
    searchInput.value=order.num;document.getElementById("order-status-filter").value="all";
    renderOrders();searchInput.focus();
  }
  const paid = order => (order.pagos || []).reduce((n, p) => n + Number(p.valor || 0), 0);
  const balance = order => Math.max(0, total(order) - paid(order));
  const states = ["Recibida", "Esperando aprobación", "Cotización rechazada", "Autorizada", "En reparación", "Esperando repuesto", "Lista para entregar", "Entregada", "Devuelta sin reparación"];
  window.JBIKER_ORDER_STATES = Object.freeze([...states]);
  let receptionPending = false;
  const orderHistory = order => Array.isArray(order.historialEstados) ? order.historialEstados : [];
  function setOrderState(order, estado, fecha = new Date().toISOString()) {
    if (order.estado === estado) return false;
    order.historialEstados = [...(orderHistory(order).length ? orderHistory(order) : [{ estado: order.estado }]), { estado, fecha }];
    order.estado = estado;
    return true;
  }
  function pauseWork(order, now = Date.now()) {
    if (!order.trabajoIniciado) return;
    const start = Date.parse(order.trabajoIniciado);
    order.tiempoTrabajoMs = (Number(order.tiempoTrabajoMs) || 0) + (Number.isFinite(start) ? Math.max(0, now - start) : 0);
    delete order.trabajoIniciado;
  }
  const paymentMethods = ["Efectivo", "Transferencia", "Tarjeta", "Otro"];
  function paymentAmount(order, {valor, medio}, allowZero = false) {
    const value = Number(valor);
    if (!String(valor ?? "").trim() || !Number.isSafeInteger(value) || value < (allowZero ? 0 : 1) || value > balance(order)) {
      notify(`Ingresa un valor ${allowZero ? "de cero" : "desde $1"} hasta ${cash(balance(order))}.`); return null;
    }
    if (value > 0 && !paymentMethods.includes(medio)) { notify("Selecciona el medio con el que recibiste el pago."); return null; }
    if (value === 0 && medio && medio !== "Sin pago") { notify("Selecciona «Sin pago» si no recibiste dinero."); return null; }
    return value;
  }
  function appendPayment(order, value, {medio, nota}, fecha = new Date().toISOString()) {
    order.pagos = [...(order.pagos || []), {id: crypto.randomUUID(), valor:value, medio, nota:String(nota || "").trim(), fecha}];
  }
  function restoreProp(record, key, previous) {
    if (!record) return;
    if (previous === undefined) delete record[key]; else record[key] = previous;
  }


  /** Returns the next sequential OT identifier from the saved order records. */
  function nextNumber() {
    const n = Math.max(0, ...data.ordenes.map(o => Number(String(o.num || "").split("-").pop()) || 0)) + 1;
    return `OT-${String(n).padStart(3, "0")}`;
  }

  /** Shrinks a reception photo before storing it as a data URL in localStorage. */
  async function compressPhoto(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    return canvas.toDataURL("image/jpeg", .58);
  }

  /** Captures the intake condition and creates the first order record. */
  function receiveForm(appointmentContext = null, quoteContext = null, presetBikeId = "") {
    if (!canUseView("ordenes")) return;
    if (receptionPending) { notify("La recepción se está preparando."); return; }
    const canRegister=canUseView("motos")&&!quoteContext&&!appointmentContext?.motoId;
    const beginRegistration=()=>window.openForm("moto",null,bike=>receiveForm(appointmentContext,null,bike.id));
    if(!data.motos.length){
      if(canRegister){notify("Primero registra la moto para abrir la recepción.");beginRegistration();}
      else notify("Pide un perfil con acceso a Motos que registre la placa.");
      return;
    }
    title.textContent = "Recibir moto";
    form.className = "form intake-form";
    form.innerHTML = '<div class="field wide"><label for="receive-bike">Moto y placa *</label><select id="receive-bike" name="motoId" required><option value="">Selecciona una moto</option>' + data.motos.map(m => `<option value="${esc(m.id)}">${esc(bikeName(m.id))}</option>`).join("") + '</select><p id="open-intake-warning" role="status"></p><button id="view-open-intake" type="button" class="btn light" hidden>Ver orden abierta</button></div><div class="field wide" id="intake-new-bike" hidden><small>Si es la primera visita de esta placa, crea la ficha antes de recibirla.</small><button type="button" class="btn light" id="register-for-intake">Registrar moto nueva</button></div><div class="field"><label for="receive-km">Kilometraje</label><input id="receive-km" name="kilometraje" type="number" min="0" step="1" placeholder="Ej. 24500"></div><div class="field"><label for="receive-fuel">Nivel de combustible</label><select id="receive-fuel" name="combustible"><option value="">No registrado</option><option>Reserva</option><option>1/4</option><option>1/2</option><option>3/4</option><option>Lleno</option></select></div><div class="field wide"><label for="receive-tech">Mecánico asignado (opcional)</label><input id="receive-tech" name="tecnico" maxlength="80" placeholder="Nombre del mecánico"></div><div class="field wide"><label for="receive-reason">Motivo de ingreso / solicitud del cliente *</label><textarea id="receive-reason" name="motivo" rows="3" maxlength="500" required placeholder="Describe qué necesita revisar o reparar"></textarea></div><div class="field wide"><label for="receive-condition">Estado visible, accesorios u observaciones</label><textarea id="receive-condition" name="observaciones" rows="3" maxlength="500" placeholder="Rayones, espejos, casco u otros elementos que deja el cliente"></textarea></div><div class="field wide"><label for="receive-photos">Fotos del estado de ingreso (opcional, máximo 3)</label><input id="receive-photos" type="file" accept="image/*" capture="environment" multiple><small id="receive-photo-note">Las fotos se reducen y se guardan con la orden.</small></div><div class="field wide"><b>Inspección de ingreso</b><small>Marca el estado visible; agrega fotos si encuentras daños.</small><div class="intake-checklist" role="group" aria-label="Controles de inspección">' + ["Carrocería y rayones", "Luces y direccionales", "Espejos y mandos", "Llantas y rines", "Frenos", "Fugas y niveles", "Accesorios y objetos"].map(item => `<label class="intake-check"><span>${esc(item)}</span><select name="checklist" required><option value="">Por revisar</option>${["Sin novedad", "Observación", "Requiere atención", "No revisado"].map(state => `<option value="${esc(item + ": " + state)}">${esc(state)}</option>`).join("")}</select></label>`).join("") + '</div></div><div class="field wide"><label for="receive-signature">Firma o constancia del cliente (opcional)</label><canvas id="receive-signature" class="signature-pad" width="600" height="150" aria-label="Área para dibujar firma"></canvas><button type="button" class="text-button" id="clear-signature">Borrar firma</button><small>La imagen se guarda con la orden como constancia de recepción.</small></div><div class="field wide"><label><input type="checkbox" name="aceptacion" required> Confirmo que revisé con el cliente el estado y los accesorios marcados en esta recepción.</label></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Crear recepción</button></div>';
    modal.classList.add("open");
    document.getElementById("cancel").onclick = closeModal;
    const signaturePad=document.getElementById("receive-signature"),signatureContext=signaturePad.getContext("2d");signatureContext.lineWidth=3;signatureContext.lineCap="round";signatureContext.strokeStyle="#20251f";let drawing=false;const point=e=>{const r=signaturePad.getBoundingClientRect();return[(e.clientX-r.left)*signaturePad.width/r.width,(e.clientY-r.top)*signaturePad.height/r.height]};signaturePad.onpointerdown=e=>{drawing=true;signaturePad.setPointerCapture(e.pointerId);const[x,y]=point(e);signatureContext.beginPath();signatureContext.moveTo(x,y)};signaturePad.onpointermove=e=>{if(!drawing)return;const[x,y]=point(e);signatureContext.lineTo(x,y);signatureContext.stroke();signaturePad.dataset.signed="true"};signaturePad.onpointerup=()=>drawing=false;signaturePad.onpointercancel=()=>drawing=false;document.getElementById("clear-signature").onclick=()=>{signatureContext.clearRect(0,0,signaturePad.width,signaturePad.height);delete signaturePad.dataset.signed};const photoInput=document.getElementById("receive-photos");
    photoInput.onchange=()=>{const files=[...photoInput.files];document.getElementById("receive-photo-note").textContent=files.length>3?"Puedes adjuntar hasta 3 fotos.":`${files.length} foto${files.length===1?"":"s"} seleccionada${files.length===1?"":"s"}.`};
    if (appointmentContext) {
      const reference = document.createElement("input");
      reference.type = "hidden"; reference.name = "citaId"; reference.value = appointmentContext.id;
      form.append(reference);
      for (const [field, value] of Object.entries({ motoId: appointmentContext.motoId, motivo: appointmentContext.motivo, tecnico: appointmentContext.tecnico, citaId: appointmentContext.id })) {
        if (form.elements[field] && value) form.elements[field].value = value;
      }
    }
    document.getElementById("intake-new-bike").hidden=!canRegister;
    document.getElementById("register-for-intake").onclick=()=>{
      const dirty=form.elements.motivo.value.trim()&&form.elements.motivo.value!==appointmentContext?.motivo||form.elements.kilometraje.value||photoInput.files.length||signaturePad.dataset.signed;
      if(dirty&&!confirm("¿Ir al registro de la moto? Se descartará lo que aún no has guardado de la recepción."))return;
      beginRegistration();
    };
    if(presetBikeId)form.elements.motoId.value=presetBikeId;
    if(quoteContext){
      form.elements.motoId.value=quoteContext.moto;
      form.elements.motoId.disabled=true;
      form.elements.motivo.value=quoteContext.detalle||"Trabajo aprobado en cotización";
    }
    const submitButton=form.querySelector(".actions button:last-child");
    const bikeField=document.getElementById("receive-bike"),openButton=document.getElementById("view-open-intake");
    function checkOpen(){
      const existing=activeFor(bikeField.value);
      document.getElementById("open-intake-warning").textContent=existing?`${existing.num} ya está abierta para esta moto. Continúa esa visita.`:"";
      openButton.hidden=!existing;
      submitButton.disabled=Boolean(existing);
      openButton.onclick=()=>{if(existing)showOrder(existing);};
    }
    bikeField.onchange=checkOpen;checkOpen();
    const submitReception = async e => {
      e.preventDefault();
      if (receptionPending) return;
      const input=new FormData(form),d=Object.fromEntries(input);
      if(quoteContext)d.motoId=quoteContext.moto;
      if(activeFor(d.motoId))return checkOpen();
      if(input.getAll("checklist").length!==7||input.getAll("checklist").some(value=>!value))return notify("Revisa los siete puntos de la inspección.");
      const files = [...photoInput.files];
      if (files.length > 3 || files.some(f => !f.type.startsWith("image/") || f.size > 12 * 1024 * 1024)) { notify("Adjunta hasta 3 fotos de máximo 12 MB cada una."); return; }
      if (!d.motivo.trim()) { notify("Escribe el motivo de ingreso."); return; }
      receptionPending = true;
      submitButton.disabled = true;
      try {
        let fotos, firma;
        try { firma = signaturePad.dataset.signed ? signaturePad.toDataURL("image/png") : ""; fotos = await Promise.all(files.map(compressPhoto)); }
        catch { notify("No se pudo preparar una foto o la firma. Intenta con otra imagen."); return; }
        if (form.onsubmit !== submitReception || !modal.classList.contains("open") || modal.inert) return;
        const bike = getMoto(d.motoId);
        if (!bike) { notify("La moto ya no está disponible. Vuelve a seleccionarla."); return; }
        const appointment = data.citas?.find(item => item.id === input.get("citaId"));
        if (input.get("citaId") && (!appointment || ["Atendida", "Cancelada"].includes(appointment.estado)||appointment.motoId&&appointment.motoId!==bike.id)) { notify("La cita ya no está pendiente. Revisa la agenda."); return; }
        if(activeFor(bike.id)){checkOpen();return;}
        const approved=quoteContext&&data.cotizaciones.find(q=>q.id===quoteContext.id);
        if(quoteContext&&(!approved||approved.estado!=="Aprobada"||approved.ordenId||approved.moto!==bike.id)){notify("La cotización cambió. Vuelve a abrirla.");return;}
        const recibido = new Date().toISOString();
        const order = {id:crypto.randomUUID(), num:nextNumber(), motoId:d.motoId, cliente:bike.cliente || "", telefono:bike.telefono || "", recibido, kilometraje:d.kilometraje ? Number(d.kilometraje) : "", combustible:d.combustible, tecnico:d.tecnico.trim(), motivo:d.motivo.trim(), observaciones:d.observaciones.trim(), checklist:input.getAll("checklist"), aceptacion:input.get("aceptacion") === "on", firmaRecepcion:firma, fotos, citaId:appointment?.id || "", estado:"Recibida", historialEstados:[{estado:"Recibida", fecha:recibido}], pagos:[], repuestosUsados:[]};
        if (appointment && !appointment.motoId) {
          order.cliente = appointment.cliente || order.cliente; order.telefono = appointment.telefono || order.telefono;
        }
        const oldKm = bike.kilometrajeActual, oldAppointmentState = appointment?.estado, oldAppointmentMoto = appointment?.motoId;
        const previousLink=approved?.ordenId;
        if(approved){
          approved.ordenId=order.id;order.cotizacionId=approved.id;
          setOrderState(order,"Autorizada",recibido);
        }
        data.ordenes.push(order);
        if (order.kilometraje !== "") bike.kilometrajeActual = Math.max(Number(oldKm) || 0, order.kilometraje);
        if (appointment) { appointment.estado = "Atendida"; appointment.motoId = bike.id; }
        try { save(); }
        catch {
          data.ordenes.pop(); restoreProp(approved,"ordenId",previousLink); restoreProp(bike, "kilometrajeActual", oldKm); restoreProp(appointment, "estado", oldAppointmentState); restoreProp(appointment, "motoId", oldAppointmentMoto);
          notify("No se pudo guardar la recepción. Revisa el espacio disponible e inténtalo de nuevo."); return;
        }
        render();showOrder(order);notify(`${order.num} creada.`);
      } finally { receptionPending=false;if(submitButton.isConnected&&form.onsubmit===submitReception)checkOpen(); }
    };
    form.onsubmit = submitReception;
  }

  /** Passes the reception context explicitly so the quote and order save together. */
  function quoteFromOrder(id) {
    const order = findOrder(id);
    if (!order || !canUseView("cotizaciones") || !getMoto(order.motoId) || !order.diagnostico?.trim()) { notify("No se puede cotizar esta orden desde tu perfil."); return; }
    openForm("cotizacion", {
      motoId: order.motoId, cliente: order.cliente, telefono: order.telefono,
      linkQuote(quote) {
        if (findOrder(id) !== order || !["Recibida", "Cotización rechazada"].includes(order.estado)) throw new Error("La orden cambió. Ábrela de nuevo.");
        const previous = linkedQuote(order);
        const saved = { id: order.cotizacionId, status: order.estado, history: order.historialEstados, link: previous?.ordenId };
        if (previous) previous.ordenId = "";
        quote.ordenId = id; order.cotizacionId = quote.id; setOrderState(order, "Esperando aprobación");
        return () => {
          restoreProp(order, "cotizacionId", saved.id); order.estado = saved.status;
          restoreProp(order, "historialEstados", saved.history); restoreProp(previous, "ordenId", saved.link);
        };
      },
    });
  }

  /** Link a quote to the same visit; require an intake when no visit exists. */
  function createOrderFromQuote(quoteId) {
    if(!canUseView("ordenes")||!canUseView("cotizaciones"))return;
    const q=data.cotizaciones.find(x=>x.id===quoteId);
    if(!q||q.estado!=="Aprobada"||q.revisionAdicional)return;
    const linked=data.ordenes.find(o=>o.cotizacionId===q.id||o.id===q.ordenId);
    if(linked)return showOrder(linked);
    const existing=activeFor(q.moto);
    if(!existing)return receiveForm(null,q);
    if(linkedQuote(existing)||existing.estado!=="Recibida"){
      showOrder(existing);notify("Ya hay una orden abierta con cotización. No se abrió otra visita.");return;
    }
    if(!existing.diagnostico?.trim()){
      showOrder(existing);notify("Registra primero el diagnóstico de la orden abierta.");return;
    }
    const before=structuredClone(existing), oldLink=q.ordenId;
    q.ordenId=existing.id;existing.cotizacionId=q.id;setOrderState(existing,"Autorizada");
    try{save();}catch{Object.assign(existing,before);restoreProp(existing,"cotizacionId",before.cotizacionId);restoreProp(existing,"historialEstados",before.historialEstados);restoreProp(q,"ordenId",oldLink);notify("No se pudo vincular la cotización.");return;}
    render();showOrder(existing);notify(`${q.num} vinculada a ${existing.num}. No se creó otra orden.`);
  }
  function returnWithoutRepair(id){
    const order=findOrder(id);
    if(!order||!canReturn(order))return notify("La orden tiene trabajo, repuestos o pagos. No puede devolverse como sin reparación.");
    title.textContent=`Devolver sin reparación · ${order.num}`;form.className="form";
    form.innerHTML='<div class="field wide"><label for="return-reason">Motivo de devolución *</label><textarea id="return-reason" name="motivo" required maxlength="500" rows="3"></textarea></div><div class="field wide"><label><input name="confirmada" type="checkbox" required> Confirmo que entregué físicamente la moto sin realizar la reparación.</label></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Confirmar devolución</button></div>';
    modal.classList.add("open");document.getElementById("cancel").onclick=closeModal;
    form.onsubmit=e=>{
      e.preventDefault();
      const reason=form.elements.motivo.value.trim();
      if(!reason||!form.elements.confirmada.checked||!canReturn(order)||findOrder(id)!==order)return;
      const old=structuredClone(order),q=linkedQuote(order),oldQuote=q?structuredClone(q):null;
      const now=new Date().toISOString();
      order.devolucion={fecha:now,motivo:reason};setOrderState(order,"Devuelta sin reparación",now);
      if(q){
        if(q.revisionAdicional){
          const previous=q.revisionAdicional,lines=(q.adicionales||[]).slice(previous.cantidadAnterior);
          q.adicionales=(q.adicionales||[]).slice(0,previous.cantidadAnterior);
          if(lines.length)q.adicionalesRechazados=[...(q.adicionalesRechazados||[]),{fecha:now,lineas:lines}];
          delete q.revisionAdicional;
        }
        q.estado="Rechazada";
      }
      try{save();}catch{Object.assign(order,old);restoreProp(order,"devolucion",old.devolucion);restoreProp(order,"historialEstados",old.historialEstados);if(q)for(const key of ["estado","adicionales","adicionalesRechazados","revisionAdicional"])restoreProp(q,key,oldQuote[key]);notify("No se pudo guardar la devolución.");return;}
      closeModal();render();notify(`${order.num} devuelta sin reparación.`);
    };
  }

  /** Records part usage and deducts inventory only when enough stock exists. */
  function addPartForm(id) {
    const order=findOrder(id);if(!order||!authorized(order)||!["En reparación","Esperando repuesto"].includes(order.estado))return;
    title.textContent = `Repuesto usado · ${order.num}`; form.className = "form";
    form.innerHTML = '<div class="field wide"><label for="used-part">Repuesto del inventario *</label><select id="used-part" name="parteId" required><option value="">Selecciona</option>' + data.partes.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)} · ${esc(p.stock)} disponibles</option>`).join("") + '</select></div><div class="field"><label for="used-qty">Cantidad *</label><input id="used-qty" name="cantidad" type="number" min="1" step="1" value="1" required></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Descontar y agregar</button></div>';
    modal.classList.add("open"); document.getElementById("cancel").onclick = closeModal;
    form.onsubmit = e => {
      e.preventDefault();if(findOrder(id)!==order||!authorized(order)||!["En reparación","Esperando repuesto"].includes(order.estado))return;const d = Object.fromEntries(new FormData(form)); const p = data.partes.find(x => x.id === d.parteId), qty = Number(d.cantidad);
      if (!p || !Number.isSafeInteger(qty) || qty < 1) return;
      if (p.stock < qty) { notify(`Stock insuficiente: quedan ${p.stock} unidades.`); return; }
      const previous={stock:p.stock,parts:order.repuestosUsados,ledger:data.movimientosInventario};
      p.stock -= qty; order.repuestosUsados = [...(order.repuestosUsados || [])]; order.repuestosUsados.push({parteId:p.id,nombre:p.nombre,cantidad:qty,costoUnitario:Number(p.costoPromedio)||0,fecha:new Date().toISOString()});
      data.movimientosInventario = [...(data.movimientosInventario || [])];
      data.movimientosInventario.push({id:crypto.randomUUID(),parteId:p.id,nombre:p.nombre,tipo:"Consumo",cantidad:qty,fecha:new Date().toISOString(),detalle:`Orden ${order.num}`});
      try{save();}catch{p.stock=previous.stock;restoreProp(order,"repuestosUsados",previous.parts);data.movimientosInventario=previous.ledger;notify("No se pudo registrar el repuesto. No se descontó stock.");return;}
      closeModal();render();notify(`${p.nombre} descontado del inventario.`);
    };
  }

  /** Captures or edits the diagnosis and the work performed on the motorcycle. */
  function diagnosisForm(id) {
    const order=findOrder(id);if(!order||closed(order))return;
    const preliminary=["Recibida","Cotización rechazada","Autorizada"].includes(order.estado)&&!order.trabajo?.trim();
    title.textContent=`${preliminary?"Diagnóstico de ingreso":"Diagnóstico y trabajo"} · ${order.num}`;form.className="form";
    form.innerHTML=`<div class="field wide"><label for="diagnosis">Diagnóstico *</label><textarea id="diagnosis" name="diagnostico" rows="3" maxlength="600" required placeholder="Hallazgo técnico"></textarea></div><div class="field wide"><label for="work-done">${preliminary?"Trabajo propuesto":"Trabajo realizado *"}</label><textarea id="work-done" name="trabajo" rows="3" maxlength="600" ${preliminary?"":"required"}></textarea></div>${preliminary?"":'<div class="field"><label for="commission">Comisión del mecánico (%)</label><input id="commission" name="comisionPct" type="number" min="0" max="100" step="0.1"></div>'}<div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Guardar diagnóstico</button></div>`;
    form.elements.diagnostico.value=order.diagnostico||"";
    form.elements.trabajo.value=(preliminary?order.trabajoPropuesto:order.trabajo)||"";
    if(!preliminary)form.elements.comisionPct.value=order.comisionPct||"";
    modal.classList.add("open");document.getElementById("cancel").onclick=closeModal;
    form.onsubmit=e=>{
      e.preventDefault();if(findOrder(id)!==order||closed(order))return;
      const d=Object.fromEntries(new FormData(form)),diag=d.diagnostico.trim(),work=d.trabajo.trim();
      if(!diag||(!preliminary&&!work))return notify("Completa el diagnóstico y el trabajo realizado.");
      const old=structuredClone(order);
      order.diagnostico=diag;
      if(preliminary)order.trabajoPropuesto=work;
      else {order.trabajo=work;order.comisionPct=Number(d.comisionPct)||0;}
      try{save();}catch{for(const key of ["diagnostico","trabajo","trabajoPropuesto","comisionPct"])restoreProp(order,key,old[key]);notify("No se pudo guardar. Conservamos lo que digitaste.");return;}
      closeModal();render();notify("Diagnóstico guardado.");
    };
  }

  function recordExtraWork(id){
    const order=findOrder(id), item=order&&pendingExtra(order);
    if(!item||!authorized(order)||!["En reparación","Lista para entregar"].includes(order.estado))return;
    title.textContent=`Registrar trabajo adicional · ${order.num}`;
    form.className="form";
    const work=(item.conceptos||[]).map(line=>`<li>${esc(line.concepto)} × ${esc(line.cantidad)}</li>`).join("");
    form.innerHTML=`<div class="field wide"><b>Conceptos autorizados · versión ${esc(item.version)}</b><ul>${work}</ul><small>Este registro no modifica el diagnóstico ni el trabajo original.</small></div><div class="field wide"><label for="extra-work-note">Trabajo adicional realizado *</label><textarea id="extra-work-note" name="realizado" rows="4" maxlength="600" required placeholder="Describe qué hiciste en los conceptos que el cliente aprobó"></textarea></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Guardar trabajo adicional</button></div>`;
    modal.classList.add("open");document.getElementById("cancel").onclick=closeModal;
    document.getElementById("extra-work-note").focus();
    form.onsubmit=e=>{
      e.preventDefault();
      if(findOrder(id)!==order||pendingExtra(order)!==item||!authorized(order)||!["En reparación","Lista para entregar"].includes(order.estado))return notify("La orden cambió. Vuelve a abrirla.");
      const note=form.elements.realizado.value.trim();
      if(!note||note.length>600)return notify("Describe el trabajo adicional realizado.");
      const before={record:order.trabajosAdicionales,estado:order.estado,history:order.historialEstados,verified:order.verificada};
      order.trabajosAdicionales=extraWork(order).map(work=>work===item?{...work,realizado:note,fechaRegistro:new Date().toISOString()}:work);
      if(order.estado==="Lista para entregar"){delete order.verificada;setOrderState(order,"En reparación");}
      try{save();}catch{
        order.trabajosAdicionales=before.record;order.estado=before.estado;
        restoreProp(order,"historialEstados",before.history);restoreProp(order,"verificada",before.verified);
        notify("No se pudo guardar. Conservamos lo que digitaste.");return;
      }
      closeModal();render();notify(pendingExtra(order)?"Trabajo guardado. Quedan adicionales por registrar.":"Trabajo adicional guardado. Verifica la orden antes de entregar.");
    };
  }

  /** Records an optional payment and marks the order delivered with balance. */
  function deliveryForm(id) {
    const order=findOrder(id);if(!order||order.estado!=="Lista para entregar"||!authorized(order))return notify("La orden necesita una cotización aprobada para entregar.");
    if(pendingExtra(order))return notify("Registra el trabajo adicional antes de entregar.");
    const nextServiceKm = order.kilometraje ? Number(order.kilometraje) + 3000 : "";
    const nextServiceDate = businessDate(new Date(), 90);
    title.textContent = `Entrega y pago · ${order.num}`; form.className = "form";
    form.innerHTML = `<div class="field wide"><small>Total ${cash(total(order))} · Pagado ${cash(paid(order))} · Saldo ${cash(balance(order))}</small></div><div class="field"><label for="pay-value">Valor recibido ahora *</label><input id="pay-value" name="valor" type="number" min="0" max="${balance(order)}" step="1" value="${balance(order)}" required></div><div class="field"><label for="pay-method">Medio de pago *</label><select id="pay-method" name="medio"><option value="">Selecciona</option><option>Efectivo</option><option>Transferencia</option><option>Tarjeta</option><option>Otro</option><option>Sin pago</option></select></div><div class="field wide"><label for="pay-note">Nota (opcional)</label><input id="pay-note" name="nota" maxlength="160" placeholder="Referencia o detalle del pago"></div><div class="field"><label for="next-service-km">Próximo mantenimiento (km)</label><input id="next-service-km" name="proximoKm" type="number" min="0" step="1" value="${nextServiceKm}" placeholder="Ej. 32.000"></div><div class="field"><label for="next-service-date">Próxima revisión por fecha</label><input id="next-service-date" name="proximaFecha" type="date" value="${nextServiceDate}"></div><div class="field wide"><small>La orden puede entregarse con saldo pendiente. El próximo mantenimiento quedará como recordatorio en el historial de la moto.</small></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Confirmar entrega</button></div>`;
    modal.classList.add("open"); document.getElementById("cancel").onclick = closeModal;
    form.onsubmit = e => {
      e.preventDefault();
      if (findOrder(id) !== order || order.estado !== "Lista para entregar" || !authorized(order) || pendingExtra(order)) { notify("La orden cambió. Ábrela de nuevo para registrar la entrega."); return; }
      const d = Object.fromEntries(new FormData(form)), value = paymentAmount(order, d, true);
      if (value === null) return;
      const now = new Date(), timestamp = now.toISOString();
      const oldOrder=structuredClone(order),quote=linkedQuote(order),oldQuote=structuredClone(quote);
      const amount=total(order);if(value>0)appendPayment(order,value,d,timestamp);
      const bike = getMoto(order.motoId);
      const oldBike=bike?{km:bike.proximoMantenimientoKm,date:bike.proximoMantenimientoFecha}:{};
      if (bike) {
        bike.proximoMantenimientoKm = Number(d.proximoKm) || "";
        bike.proximoMantenimientoFecha = d.proximaFecha || "";
      }
      setOrderState(order, "Entregada", timestamp);
      order.entregada=timestamp;order.totalCerrado=amount;
      if (quote) {
        quote.estado = "Entregada";
        quote.fechaEntrega = businessDate(now);
      }
      pauseWork(order, now.getTime());
      try{save();}catch{
        Object.assign(order,oldOrder);for(const k of ["pagos","historialEstados","entregada","totalCerrado","trabajoIniciado","tiempoTrabajoMs"])restoreProp(order,k,oldOrder[k]);
        if(quote){Object.assign(quote,oldQuote);restoreProp(quote,"fechaEntrega",oldQuote.fechaEntrega);}
        restoreProp(bike,"proximoMantenimientoKm",oldBike.km);restoreProp(bike,"proximoMantenimientoFecha",oldBike.date);
        notify("No se pudo guardar la entrega. No se registró el pago.");return;
      }
      closeModal();render();notify(balance(order) ? `Moto entregada. Saldo pendiente: ${cash(balance(order))}.` : value > 0 ? "Moto entregada y pago registrado." : "Moto entregada.");
    };
  }

  /** Records a later payment without changing delivery status or date. */
  function addPaymentForm(id) {
    const order = findOrder(id);
    if (!order || order.estado !== "Entregada" || balance(order) <= 0) return;
    title.textContent = `Registrar abono · ${order.num}`;
    form.className = "form";
    form.innerHTML = `<div class="field wide"><b>Saldo actual: ${cash(balance(order))}</b></div><div class="field"><label for="payment-amount">Valor recibido</label><input id="payment-amount" name="valor" type="number" min="1" max="${balance(order)}" step="1" inputmode="numeric" required></div><div class="field"><label for="payment-method">Medio de pago</label><select id="payment-method" name="medio" required><option value="">Selecciona</option>${paymentMethods.map(m => `<option>${m}</option>`).join("")}</select></div><div class="field wide"><label for="payment-note">Referencia o nota (opcional)</label><input id="payment-note" name="nota" maxlength="160"></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn" type="submit">Guardar abono</button></div>`;
    modal.classList.add("open");
    document.getElementById("cancel").onclick = closeModal;
    let submitted = false;
    form.onsubmit = e => {
      e.preventDefault();
      if (submitted) return;
      const current = findOrder(id);
      if (!current || current.estado !== "Entregada") { notify("La orden cambió. Ábrela de nuevo para verificar el saldo."); return; }
      const input = Object.fromEntries(new FormData(form)), value = paymentAmount(current, input);
      if (value === null) return;
      submitted = true;
      const previous = current.pagos;
      appendPayment(current, value, input);
      try { save(); }
      catch { restoreProp(current, "pagos", previous); submitted = false; notify("No se pudo guardar el abono. Revisa el almacenamiento e inténtalo de nuevo."); return; }
      closeModal(); render(); notify(`Abono registrado. Saldo: ${cash(balance(current))}.`);
    };
  }
  function historyChips(order) {
    const events = orderHistory(order).filter(event => event && typeof event.estado === "string");
    if (!events.length || events.at(-1).estado !== order.estado) events.push({estado:order.estado});
    return events.map(({estado, fecha}, index) => {
      const instant = Date.parse(fecha);
      const label = Number.isFinite(instant) ? ` · ${date(businessDate(new Date(instant)))}` : "";
      return `<span class="flow-step ${index === events.length - 1 ? "current" : "passed"}">${esc(estado)}${esc(label)}</span>`;
    }).join("");
  }
  const searchText = value => String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

  /** Renders the order cards and actions allowed by each workflow state. */
  function renderOrders() {
    if (!canUseView("ordenes")) { root.replaceChildren(); return; }
    if (!root) return;
    const active = data.ordenes.filter(o => !closed(o)).length;
    const stat = document.getElementById("active-orders-count"); if (stat) stat.textContent=active===1?"1 orden activa":`${active} órdenes activas`;
    if (!data.ordenes.length) { root.innerHTML = '<div class="card order-empty"><b>Aún no hay motos recibidas.</b><p>Empieza registrando la entrada; luego podrás cotizar, reparar y registrar la entrega.</p><button class="btn" data-receive>＋ Recibir moto</button></div>'; return; }
    const selectedState = document.getElementById("order-status-filter")?.value || "all";
    const search = searchText(searchInput?.value);
    const visibleOrders = data.ordenes.filter(order => {
      if (selectedState !== "all" && order.estado !== selectedState) return false;
      if (!search) return true;
      const bike = getMoto(order.motoId);
      return [order.num, order.cliente || bike?.cliente, order.telefono || bike?.telefono, bike?.placa, bike?.marca, bike?.modelo].some(value => searchText(value).includes(search));
    });
    if (!visibleOrders.length) { root.innerHTML = '<div class="card order-empty">No hay órdenes que coincidan con los filtros.</div>'; return; }
    root.innerHTML = visibleOrders.slice().reverse().map(o => {
      const q = linkedQuote(o), used = o.repuestosUsados || [];
      const id=esc(o.id), extra=pendingExtra(o);
      const extraButton=`<button class="btn" data-order-extra-work="${id}">Registrar trabajo adicional</button>`;
      const diagLabel=["En reparación","Esperando repuesto"].includes(o.estado)?o.trabajo?"Editar trabajo realizado":"Registrar trabajo realizado":o.diagnostico?"Editar diagnóstico":"Registrar diagnóstico";
      const diag=(main=false)=>`<button class="btn${main?"":" light"}" data-order-diagnosis="${id}">${diagLabel}</button>`;
      const secondaryReturn=canReturn(o)?`<button class="btn light" data-return-order="${id}">Devolver sin reparación</button>`:"";
      let primary="",secondary="",hint="";
      if(["Recibida","Cotización rechazada"].includes(o.estado)){
        if(o.diagnostico?.trim()&&canUseView("cotizaciones")){
          primary=`<button class="btn" data-order-quote="${id}">${o.estado==="Recibida"?"Crear cotización":"Crear nueva cotización"}</button>`;secondary=diag()+secondaryReturn;hint="Cotiza el trabajo propuesto desde esta orden.";
        }else{primary=diag(true);secondary=secondaryReturn;hint=o.diagnostico?"Pide al administrador con permisos que cree la cotización.":"Registra lo que encontraste antes de cotizar.";}
      }else if(o.estado==="Devuelta sin reparación"){hint="Visita cerrada sin reparación.";
      }else if(o.estado==="Entregada"){
        hint=balance(o)>0?"La entrega ya quedó registrada. Cobra el saldo en esta misma orden.":"Entrega registrada y saldo al día.";
        primary=balance(o)>0?`<button class="btn" data-order-payment="${id}">Registrar abono</button>`:"";
        secondary=`<button class="btn light" data-followup="${id}">Seguimiento por WhatsApp</button>`;
      }else if(o.estado==="Esperando aprobación"||!authorized(o)){
        hint=q?.revisionAdicional?"El adicional está pendiente. No puedes entregar ni cobrarlo hasta resolverlo.":"Confirma con el cliente antes de reparar o entregar.";
        if(q&&canUseView("cotizaciones"))primary=`<button class="btn" data-open-quote="${esc(q.id)}">Revisar aprobación</button>`;
        secondary=secondaryReturn;
      }else if(o.estado==="Autorizada"){
        primary=o.diagnostico?.trim()?`<button class="btn" data-order-state="En reparación" data-order-id="${id}">Iniciar reparación</button>`:diag(true);secondary=secondaryReturn;hint=o.diagnostico?"El presupuesto aprobado ya está vinculado.":"Registra el diagnóstico antes de iniciar el trabajo.";
      }else if(["En reparación","Esperando repuesto"].includes(o.estado)){
        primary=o.estado==="Esperando repuesto"?`<button class="btn" data-order-state="En reparación" data-order-id="${id}">Reanudar reparación</button>`:!o.trabajo?.trim()?diag(true):extra?extraButton:`<button class="btn" data-order-state="Lista para entregar" data-order-id="${id}">Verificar y dejar lista</button>`;
        secondary=(o.estado==="En reparación"?`<button class="btn light" data-work-timer="${id}">${o.trabajoIniciado?"■ Pausar tiempo":"▶ Iniciar tiempo"}</button>`:'<span class="badge">Tiempo pausado</span>')+
          (primary===diag(true)?"":diag())+`<button class="btn light" data-used-part="${id}">＋ Registrar repuesto usado</button>`+(o.estado==="En reparación"?`<button class="btn light" data-order-state="Esperando repuesto" data-order-id="${id}">Esperando repuesto</button>`:"");
        hint=o.estado==="Esperando repuesto"?"Reanuda cuando tengas el repuesto.":!o.trabajo?.trim()?"Registra el trabajo realizado antes de dejarla lista.":extra?"Registra el adicional que el cliente ya aprobó, por separado del trabajo anterior.":"Comprueba el trabajo antes de avisar al cliente.";
      }else if(o.estado==="Lista para entregar"){
        if(extra){primary=extraButton;hint="Hay un trabajo adicional por registrar. La entrega sigue bloqueada.";}else{primary=`<button class="btn" data-deliver-order="${id}">Registrar pago y entregar</button>`;secondary=`<button class="btn light" data-order-whatsapp="${id}">Avisar por WhatsApp</button>`;hint="Confirma la entrega física y registra solo lo recibido."; }
      }
      const next=`<div class="order-next"><small>${closed(o)?"ESTADO DE LA VISITA":"PRÓXIMO PASO"}</small><p>${esc(hint)}</p>${primary}</div>`;
      const flow = historyChips(o);
      const evidence=extraWork(o).map(item=>`<p><b>Adicional v${esc(item.version)} · ${item.fechaRegistro?"Realizado":"Por registrar"}:</b> ${(item.conceptos||[]).map(line=>esc(line.concepto)).join(", ")}${item.realizado?" · "+esc(item.realizado):""}</p>`).join("");
      const photos = Array.isArray(o.fotos) ? o.fotos.filter(isWorkshopRaster) : [];
      return `<article class="card order-card"><header class="order-head"><div><span class="order-number">${esc(o.num)}</span><h2>${esc(bikeName(o.motoId))}</h2><small>${esc(o.cliente)} · recibido ${date(businessDate(new Date(o.recibido)))}</small></div><span class="badge ${o.estado==="Entregada"?"":o.estado==="Lista para entregar"?"": "pending"}">${esc(o.estado)}</span></header><div class="order-actions order-primary">${next}</div><div class="order-flow" aria-label="Historial de estados">${flow}</div><div class="order-details"><p><b>Solicitud:</b> ${esc(o.motivo)}</p>${o.devolucion?`<p><b>Devolución:</b> ${date(businessDate(new Date(o.devolucion.fecha)))} · ${esc(o.devolucion.motivo)}</p>`:""}${o.tecnico?`<p><b>Mecánico:</b> ${esc(o.tecnico)}</p>`:""}${o.tiempoTrabajoMs||o.trabajoIniciado?`<p><b>Tiempo de trabajo:</b> ${Math.floor(((Number(o.tiempoTrabajoMs)||0)+(o.trabajoIniciado?Math.max(0,Date.now()-Date.parse(o.trabajoIniciado)):0))/60000)} min</p>`:""}${o.kilometraje!=null&&o.kilometraje!==""&&Number.isFinite(Number(o.kilometraje))?`<span>Kilometraje: ${Number(o.kilometraje).toLocaleString("es-CO")} km</span>`:""}${o.combustible?`<span>Combustible: ${esc(o.combustible)}</span>`:""}${o.observaciones?`<p><b>Ingreso:</b> ${esc(o.observaciones)}</p>`:""}${o.checklist?.length?`<p><b>Checklist de ingreso:</b> ${o.checklist.map((item)=>esc(typeof item==="string"?item:`${item.nombre}: ${item.estado}`)).join(" · ")}</p>`:""}${o.aceptacion?`<small>El cliente confirmó la revisión del estado de ingreso.</small>`:""}${isWorkshopRaster(o.firmaRecepcion)?`<img class="signature-preview" src="${esc(o.firmaRecepcion)}" alt="Firma de recepción">`:""}${o.diagnostico?`<p><b>Diagnóstico:</b> ${esc(o.diagnostico)}</p><p><b>Trabajo:</b> ${esc(o.trabajo||"")}</p>${o.trabajoPropuesto?`<p><b>Trabajo propuesto:</b> ${esc(o.trabajoPropuesto)}</p>`:""}`:""}${photos.length?`<div class="order-photos">${photos.map((src,i)=>`<img src="${esc(src)}" alt="Foto ${i+1} del ingreso de ${esc(o.num)}">`).join("")}</div>`:""}${evidence}${q?`<p><b>Cotización:</b> ${esc(q.num)} · ${esc(q.estado)} · ${cash(quoteTotal(q))}${q.revisionAdicional?" (aprobado: "+cash(total(o))+")":""}</p>`:""}${used.length?`<div class="used-parts"><b>Repuestos usados</b>${used.map(p=>`<span>${esc(p.nombre)} × ${esc(p.cantidad)}</span>`).join("")}</div>`:""}${o.estado==="Entregada"?`<p><b>Pagado:</b> ${cash(paid(o))} · <b>Saldo:</b> ${cash(balance(o))}</p>${(o.pagos||[]).map(p=>`<small>${cash(p.valor)} · ${esc(p.medio)} · ${date(businessDate(new Date(p.fecha)))}</small>`).join("<br>")}`:""}</div><footer class="order-actions">${secondary?'<div class="order-secondary">'+secondary+'</div>':""}${q?`<button class="text-button" data-print="${esc(q.id)}">Ver cotización PDF</button><button class="text-button" data-whatsapp="${esc(q.id)}">Enviar cotización</button><button class="text-button" data-request-approval="${esc(q.id)}">Solicitar aprobación</button>`:""}</footer></article>`;
    }).join("");
  }

  window.renderOrders = renderOrders;

  /** New amounts are never authorized just by changing the work stage. */
  function holdOrder(order) {
    if(!order||closed(order)||order.estado==="Esperando aprobación")return;
    if(["Autorizada","En reparación","Esperando repuesto","Lista para entregar"].includes(order.estado))order.reanudarTrasAprobacion=order.estado;
    pauseWork(order);setOrderState(order,"Esperando aprobación");
  }
  window.JBIKER_PREPARE_EXTRA=q=>{
    const o=data.ordenes.find(x=>x.cotizacionId===q.id||x.id===q.ordenId);
    if(q.estado==="Aprobada"&&!q.revisionAdicional)q.revisionAdicional={cantidadAnterior:(q.adicionales||[]).length,totalAnterior:quoteTotal(q),aprobacion:q.aprobacion||null};
    holdOrder(o);
  };
  window.JBIKER_QUOTE_STATUS=(q,newStatus,evidence={})=>{
    const o=data.ordenes.find(x=>x.cotizacionId===q.id||x.id===q.ordenId);
    if(o&&closed(o))return false;
    if(newStatus==="Aprobada"){
      const amount=quoteTotal(q);
      q.aprobacion={fecha:new Date().toISOString(),total:amount,medio:evidence.medio||"Registrada en JBiker",nota:evidence.nota||"",version:(Number(q.aprobacion?.version)||0)+1};
      const fromReady=o?.reanudarTrasAprobacion==="Lista para entregar";
      if(o&&q.revisionAdicional){
        const lines=(q.adicionales||[]).slice(q.revisionAdicional.cantidadAnterior);
        if(lines.length)o.trabajosAdicionales=[...extraWork(o),{
          id:crypto.randomUUID(),version:q.aprobacion.version,fechaAprobacion:q.aprobacion.fecha,
          conceptos:lines.map(({concepto,cantidad,valor})=>({concepto,cantidad,valor}))
        }];
      }
      q.estado="Aprobada";delete q.revisionAdicional;
      if(o){
        if(fromReady)delete o.verificada;
        setOrderState(o,fromReady?"En reparación":o.reanudarTrasAprobacion||"Autorizada");
        delete o.reanudarTrasAprobacion;
      }
    }else if(newStatus==="Rechazada"&&q.revisionAdicional){
      const previous=q.revisionAdicional,removed=q.adicionales.splice(previous.cantidadAnterior);
      q.adicionalesRechazados=[...(q.adicionalesRechazados||[]),{fecha:new Date().toISOString(),lineas:removed}];
      q.estado="Aprobada";if(previous.aprobacion)q.aprobacion=previous.aprobacion;
      delete q.revisionAdicional;
      if(o){setOrderState(o,o.reanudarTrasAprobacion||"Autorizada");delete o.reanudarTrasAprobacion;}
      notify("Adicional rechazado. Se conservó el valor aprobado anteriormente.");
    }else{
      q.estado=newStatus;
      if(o){holdOrder(o);if(newStatus==="Rechazada")setOrderState(o,"Cotización rechazada");}
    }
    return true;
  };

  window.JBIKER_REQUEST_APPROVAL=(quote)=>{
    const amount=quoteTotal(quote);
    title.textContent=`Registrar aprobación · ${quote.num}`;form.className="form";
    form.innerHTML=`<p class="field wide">Total de esta versión: <b>${cash(amount)}</b>. Continúa solo si el cliente la aprobó.</p><div class="field wide"><label for="approval-medium">Medio de aprobación *</label><select id="approval-medium" name="medio" required><option value="">Selecciona</option><option>WhatsApp</option><option>Presencial</option><option>Llamada</option><option>Otro</option></select></div><div class="field wide"><label for="approval-note">Referencia u observación (opcional)</label><input id="approval-note" name="nota" maxlength="250"></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Confirmar aprobación</button></div>`;
    modal.classList.add("open");document.getElementById("cancel").onclick=closeModal;
    form.onsubmit=e=>{
      e.preventDefault();
      if(!canUseView("cotizaciones")||!data.cotizaciones.includes(quote)||quoteTotal(quote)!==amount)return notify("La cotización cambió. Ábrela otra vez.");
      const d=Object.fromEntries(new FormData(form));
      if(!["WhatsApp","Presencial","Llamada","Otro"].includes(d.medio))return;
      const before=structuredClone(data);
      if(!window.JBIKER_QUOTE_STATUS(quote,"Aprobada",d))return;
      try{save();}catch{data=before;render();notify("No se pudo registrar la aprobación.");return;}
      closeModal();render();notify("Aprobación y total registrados.");
    };
  };

  const baseRender = window.render;
  window.render = function() { baseRender(); renderOrders(); };
  const baseGo = window.go;
  window.go = function(v) { baseGo(v); if (v === "ordenes" && canUseView(v)) renderOrders(); };
  const baseTables = window.renderTables;
  window.renderTables = function() { baseTables(); decorateQuotes(); };

  /** Adds order links/actions to quote cards without duplicating order data. */
  function decorateQuotes() {
    const host = document.getElementById("quotes"); if (!host) return;
    for (const q of data.cotizaciones) {
      const card = [...host.querySelectorAll(".quote-fold")].find(d => d.dataset.quoteId === q.id);
      if (!card) continue;
      const content = card.querySelector(".quote-content"); if (!content) continue;
      const old = content.querySelector("[data-create-order]"); if (old) old.remove();
      content.querySelector(".linked-order-note")?.remove();
      const order = data.ordenes.find(o => o.cotizacionId === q.id || o.id === q.ordenId);
      if (order) {
        const info = document.createElement("small"); info.className="linked-order-note"; info.textContent=`Orden vinculada: ${order.num} · ${order.estado}`; content.insertBefore(info, content.querySelector(".quote-actions"));
        if (order.estado === "Entregada") content.querySelector("[data-extra]")?.remove();
      }
      else if (q.estado === "Aprobada" && canUseView("ordenes")) { const b = document.createElement("button"); b.className="text-button"; b.dataset.createOrder=q.id; b.textContent=activeFor(q.moto)?"Vincular a orden abierta":"Recibir con cotización aprobada"; content.querySelector(".quote-actions")?.prepend(b); }
    }
  }

  root.addEventListener("click", e => {
    const giveBack=e.target.closest("[data-return-order]");if(giveBack)return returnWithoutRepair(giveBack.dataset.returnOrder);
    const approval=e.target.closest("[data-open-quote]");
    if(approval&&canUseView("cotizaciones")){
      go("cotizaciones");
      const find=document.getElementById("find-quote"),filter=document.getElementById("filter-quote");find.value="";filter.value="all";renderTables();
      const panel=[...document.querySelectorAll(".quote-fold")].find(node=>node.dataset.quoteId===approval.dataset.openQuote);
      if(panel){panel.open=true;panel.querySelector("[data-status]")?.focus();}
      return;
    }
    const quote = e.target.closest("[data-order-quote]"); if (quote) return quoteFromOrder(quote.dataset.orderQuote);
    const timer = e.target.closest("[data-work-timer]");
    if (timer) {
      const order = findOrder(timer.dataset.workTimer);
      if (!order || order.estado !== "En reparación") return;
      if (order.trabajoIniciado) { pauseWork(order); notify("Tiempo de trabajo pausado."); }
      else { order.trabajoIniciado = new Date().toISOString(); notify("Temporizador iniciado."); }
      save(); renderOrders(); return;
    }
    const state = e.target.closest("[data-order-state]");
    if (state) {
      const order = findOrder(state.dataset.orderId), next = state.dataset.orderState;
      if(!order||!states.includes(next)||!authorized(order))return;
      if(!({"Autorizada":["En reparación"],"En reparación":["Esperando repuesto","Lista para entregar"],"Esperando repuesto":["En reparación"]}[order.estado]||[]).includes(next))return;
      if(next==="Lista para entregar"&&pendingExtra(order))return notify("Registra todos los trabajos adicionales antes de verificar la orden.");
      if (next === "Lista para entregar" && (!order.diagnostico?.trim() || !order.trabajo?.trim())) { notify("Registra primero el diagnóstico y el trabajo realizado."); return; }
      if(order.estado==="Autorizada"&&!order.diagnostico?.trim())return notify("Registra primero el diagnóstico.");
      if(next==="Lista para entregar"&&!confirm("¿Verificaste que el trabajo autorizado quedó terminado y la moto está lista para entregar?"))return;
      const before=structuredClone(order);
      if(next==="Lista para entregar")order.verificada=new Date().toISOString();
      if (["Esperando repuesto", "Lista para entregar"].includes(next)) pauseWork(order);
      if(setOrderState(order,next)){
        try{save();}catch{Object.assign(order,before);for(const k of ["verificada","historialEstados","trabajoIniciado","tiempoTrabajoMs"])restoreProp(order,k,before[k]);notify("No se pudo guardar el cambio de etapa.");return;}
        render();notify(`${order.num}: ${order.estado}.`);
      }
      return;
    }
    const payment = e.target.closest("[data-order-payment]");
    if (payment) return addPaymentForm(payment.dataset.orderPayment);
    const extra=e.target.closest("[data-order-extra-work]");if(extra)return recordExtraWork(extra.dataset.orderExtraWork);
    const diagnosis = e.target.closest("[data-order-diagnosis]"); if(diagnosis)return diagnosisForm(diagnosis.dataset.orderDiagnosis);
    const part = e.target.closest("[data-used-part]"); if (part) return addPartForm(part.dataset.usedPart);
    const deliver = e.target.closest("[data-deliver-order]"); if (deliver) return deliveryForm(deliver.dataset.deliverOrder);
    const whatsApp = e.target.closest("[data-order-whatsapp]"); if (whatsApp) { const o=findOrder(whatsApp.dataset.orderWhatsapp), phone=String(o?.telefono||"").replace(/\D/g,""); if(!phone){notify("Agrega el teléfono del cliente en la ficha de la moto para enviar el aviso.");return;} const text=`Hola ${o.cliente}, tu moto ${bikeName(o.motoId)} ya está lista para entregar en J Biker.`; window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`,"_blank","noopener"); }
  });
  document.addEventListener("click", e => { const follow=e.target.closest("[data-followup]"); if(follow){const o=findOrder(follow.dataset.followup),m=o&&getMoto(o.motoId);if(o){const destination=whatsappRecipient(o.telefono||m?.telefono);const message=`Hola ${o.cliente}, queremos saber cómo quedó tu moto ${m?.placa||""} después del servicio en JBiker. Si necesitas algo, estamos atentos.`;window.open(destination?`https://wa.me/${destination}?text=${encodeURIComponent(message)}`:`https://wa.me/?text=${encodeURIComponent(message)}`,"_blank","noopener");}return;} const receive=e.target.closest("[data-receive]"); if(receive)return receiveForm(); const create=e.target.closest("[data-create-order]"); if(create) createOrderFromQuote(create.dataset.createOrder); });
  searchInput?.addEventListener("input", renderOrders);
  window.JBIKER_RECEIVE_APPOINTMENT = receiveForm;
  renderOrders(); decorateQuotes();
})();
