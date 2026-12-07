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
  const total = order => {
    const q = linkedQuote(order);
    return q ? quoteTotal(q) : Number(order.total || 0);
  };
  const paid = order => (order.pagos || []).reduce((n, p) => n + Number(p.valor || 0), 0);
  const balance = order => Math.max(0, total(order) - paid(order));
  const states = ["Recibida", "Esperando aprobación", "Cotización rechazada", "Autorizada", "En reparación", "Esperando repuesto", "Lista para entregar", "Entregada"];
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
  function receiveForm(appointmentContext = null) {
    if (!canUseView("ordenes")) return;
    if (receptionPending) { notify("La recepción se está preparando."); return; }
    if (!data.motos.length) { notify("Primero registra una moto para abrir la recepción."); go("motos"); return; }
    title.textContent = "Recibir moto";
    form.className = "form";
    form.innerHTML = '<div class="field wide"><label for="receive-bike">Moto y placa *</label><select id="receive-bike" name="motoId" required><option value="">Selecciona una moto</option>' + data.motos.map(m => `<option value="${esc(m.id)}">${esc(bikeName(m.id))}</option>`).join("") + '</select></div><div class="field"><label for="receive-km">Kilometraje</label><input id="receive-km" name="kilometraje" type="number" min="0" step="1" placeholder="Ej. 24500"></div><div class="field"><label for="receive-fuel">Nivel de combustible</label><select id="receive-fuel" name="combustible"><option value="">No registrado</option><option>Reserva</option><option>1/4</option><option>1/2</option><option>3/4</option><option>Lleno</option></select></div><div class="field wide"><label for="receive-tech">Mecánico asignado (opcional)</label><input id="receive-tech" name="tecnico" maxlength="80" placeholder="Nombre del mecánico"></div><div class="field wide"><label for="receive-reason">Motivo de ingreso / solicitud del cliente *</label><textarea id="receive-reason" name="motivo" rows="3" maxlength="500" required placeholder="Describe qué necesita revisar o reparar"></textarea></div><div class="field wide"><label for="receive-condition">Estado visible, accesorios u observaciones</label><textarea id="receive-condition" name="observaciones" rows="3" maxlength="500" placeholder="Rayones, espejos, casco u otros elementos que deja el cliente"></textarea></div><div class="field wide"><label for="receive-photos">Fotos del estado de ingreso (opcional, máximo 3)</label><input id="receive-photos" type="file" accept="image/*" capture="environment" multiple><small id="receive-photo-note">Las fotos se reducen y se guardan con la orden.</small></div><div class="field wide"><b>Inspección de ingreso</b><small>Marca el estado visible; agrega fotos si encuentras daños.</small><div class="intake-checklist"><label>Carrocería y rayones<select name="checklist"><option>Carrocería y rayones: Sin novedad</option><option>Carrocería y rayones: Observación</option><option>Carrocería y rayones: Requiere atención</option></select></label><label>Luces y direccionales<select name="checklist"><option>Luces y direccionales: Sin novedad</option><option>Luces y direccionales: Observación</option><option>Luces y direccionales: Requiere atención</option></select></label><label>Espejos y mandos<select name="checklist"><option>Espejos y mandos: Sin novedad</option><option>Espejos y mandos: Observación</option><option>Espejos y mandos: Requiere atención</option></select></label><label>Llantas y rines<select name="checklist"><option>Llantas y rines: Sin novedad</option><option>Llantas y rines: Observación</option><option>Llantas y rines: Requiere atención</option></select></label><label>Frenos<select name="checklist"><option>Frenos: Sin novedad</option><option>Frenos: Observación</option><option>Frenos: Requiere atención</option></select></label><label>Fugas y niveles<select name="checklist"><option>Fugas y niveles: Sin novedad</option><option>Fugas y niveles: Observación</option><option>Fugas y niveles: Requiere atención</option></select></label><label>Accesorios y objetos<select name="checklist"><option>Accesorios y objetos: Sin novedad</option><option>Accesorios y objetos: Observación</option><option>Accesorios y objetos: Requiere atención</option></select></label></div></div><div class="field wide"><label for="receive-signature">Firma o constancia del cliente (opcional)</label><canvas id="receive-signature" class="signature-pad" width="600" height="150" aria-label="Área para dibujar firma"></canvas><button type="button" class="text-button" id="clear-signature">Borrar firma</button><small>La imagen se guarda con la orden como constancia de recepción.</small></div><div class="field wide"><label><input type="checkbox" name="aceptacion" required> Confirmo que revisé con el cliente el estado y los accesorios marcados en esta recepción.</label></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Crear recepción</button></div>';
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
    const submitButton = form.querySelector(".actions button:last-child");
    const submitReception = async e => {
      e.preventDefault();
      if (receptionPending) return;
      const input = new FormData(form), d = Object.fromEntries(input);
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
        if (input.get("citaId") && (!appointment || ["Atendida", "Cancelada"].includes(appointment.estado))) { notify("La cita ya no está pendiente. Revisa la agenda."); return; }
        const recibido = new Date().toISOString();
        const order = {id:crypto.randomUUID(), num:nextNumber(), motoId:d.motoId, cliente:bike.cliente || "", telefono:bike.telefono || "", recibido, kilometraje:d.kilometraje ? Number(d.kilometraje) : "", combustible:d.combustible, tecnico:d.tecnico.trim(), motivo:d.motivo.trim(), observaciones:d.observaciones.trim(), checklist:input.getAll("checklist"), aceptacion:input.get("aceptacion") === "on", firmaRecepcion:firma, fotos, citaId:appointment?.id || "", estado:"Recibida", historialEstados:[{estado:"Recibida", fecha:recibido}], pagos:[], repuestosUsados:[]};
        if (appointment && !appointment.motoId) {
          order.cliente = appointment.cliente || order.cliente; order.telefono = appointment.telefono || order.telefono;
        }
        const oldKm = bike.kilometrajeActual, oldAppointmentState = appointment?.estado, oldAppointmentMoto = appointment?.motoId;
        data.ordenes.push(order);
        if (order.kilometraje !== "") bike.kilometrajeActual = Math.max(Number(oldKm) || 0, order.kilometraje);
        if (appointment) { appointment.estado = "Atendida"; appointment.motoId = bike.id; }
        try { save(); }
        catch {
          data.ordenes.pop(); restoreProp(bike, "kilometrajeActual", oldKm); restoreProp(appointment, "estado", oldAppointmentState); restoreProp(appointment, "motoId", oldAppointmentMoto);
          notify("No se pudo guardar la recepción. Revisa el espacio disponible e inténtalo de nuevo."); return;
        }
        closeModal(); render(); go("ordenes"); notify(`${order.num} creada.`);
      } finally { receptionPending = false; submitButton.disabled = false; }
    };
    form.onsubmit = submitReception;
  }

  /** Passes the reception context explicitly so the quote and order save together. */
  function quoteFromOrder(id) {
    const order = findOrder(id);
    if (!order || !canUseView("cotizaciones") || !getMoto(order.motoId)) { notify("No se puede cotizar esta orden desde tu perfil."); return; }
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

  /** Converts an approved quote into one authorized order, avoiding duplicates. */
  function createOrderFromQuote(quoteId) {
    const q = data.cotizaciones.find(x => x.id === quoteId); if (!q || q.estado !== "Aprobada") return;
    const existing = data.ordenes.find(o => o.cotizacionId === q.id || o.id === q.ordenId);
    if (existing) { go("ordenes"); return; }
    const m = getMoto(q.moto);
    const order = {id: crypto.randomUUID(), num: nextNumber(), motoId: q.moto, cliente: q.cliente, telefono: q.telefono || m?.telefono || "", recibido: new Date().toISOString(), kilometraje: "", combustible: "", motivo: q.detalle || "Trabajo aprobado en cotización", observaciones: "Creada desde cotización aprobada", estado: "Autorizada", cotizacionId: q.id, pagos: [], repuestosUsados: []};
    order.historialEstados = [{ estado: "Autorizada", fecha: order.recibido }];
    q.ordenId = order.id; data.ordenes.push(order); save(); render(); go("ordenes"); notify(`${q.num} convertida en ${order.num}.`);
  }

  /** Records part usage and deducts inventory only when enough stock exists. */
  function addPartForm(id) {
    const order = findOrder(id); if (!order) return;
    title.textContent = `Repuesto usado · ${order.num}`; form.className = "form";
    form.innerHTML = '<div class="field wide"><label for="used-part">Repuesto del inventario *</label><select id="used-part" name="parteId" required><option value="">Selecciona</option>' + data.partes.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)} · ${p.stock} disponibles</option>`).join("") + '</select></div><div class="field"><label for="used-qty">Cantidad *</label><input id="used-qty" name="cantidad" type="number" min="1" step="1" value="1" required></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Descontar y agregar</button></div>';
    modal.classList.add("open"); document.getElementById("cancel").onclick = closeModal;
    form.onsubmit = e => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(form)); const p = data.partes.find(x => x.id === d.parteId), qty = Number(d.cantidad);
      if (!p || !Number.isSafeInteger(qty) || qty < 1) return;
      if (p.stock < qty) { notify(`Stock insuficiente: quedan ${p.stock} unidades.`); return; }
      p.stock -= qty; order.repuestosUsados = order.repuestosUsados || []; order.repuestosUsados.push({parteId:p.id,nombre:p.nombre,cantidad:qty,costoUnitario:Number(p.costoPromedio)||0,fecha:new Date().toISOString()});
      data.movimientosInventario = data.movimientosInventario || [];
      data.movimientosInventario.push({id:crypto.randomUUID(),parteId:p.id,nombre:p.nombre,tipo:"Consumo",cantidad:qty,fecha:new Date().toISOString(),detalle:`Orden ${order.num}`});
      closeModal(); save(); render(); notify(`${p.nombre} descontado del inventario.`);
    };
  }

  /** Captures or edits the diagnosis and the work performed on the motorcycle. */
  function diagnosisForm(id) {
    const order=findOrder(id); if(!order)return;
    title.textContent=`Diagnóstico y trabajo · ${order.num}`; form.className="form";
    form.innerHTML=`<div class="field wide"><label for="diagnosis">Diagnóstico *</label><textarea id="diagnosis" name="diagnostico" rows="3" maxlength="600" required placeholder="Hallazgo técnico de la revisión"></textarea></div><div class="field wide"><label for="work-done">Trabajo por realizar o realizado *</label><textarea id="work-done" name="trabajo" rows="3" maxlength="600" required placeholder="Describe las tareas autorizadas"></textarea></div><div class="field"><label for="commission-rate">Comisión del mecánico (%)</label><input id="commission-rate" name="comisionPct" type="number" min="0" max="100" step="0.5" value="${Number(order.comisionPct)||0}"></div><div class="field"><small>Se calcula sobre conceptos clasificados como mano de obra.</small></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Guardar diagnóstico</button></div>`;
    form.elements.namedItem("diagnostico").value=order.diagnostico||""; form.elements.namedItem("trabajo").value=order.trabajo||"";
    modal.classList.add("open"); document.getElementById("cancel").onclick=closeModal;
    form.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form));order.diagnostico=d.diagnostico.trim();order.trabajo=d.trabajo.trim();order.comisionPct=Number(d.comisionPct)||0;closeModal();save();renderOrders();notify("Diagnóstico y trabajo guardados.");};
  }

  /** Records an optional payment and marks the order delivered with balance. */
  function deliveryForm(id) {
    const order = findOrder(id); if (!order) return;
    const nextServiceKm = order.kilometraje ? Number(order.kilometraje) + 3000 : "";
    const nextServiceDate = businessDate(new Date(), 90);
    title.textContent = `Entrega y pago · ${order.num}`; form.className = "form";
    form.innerHTML = `<div class="field wide"><small>Total ${cash(total(order))} · Pagado ${cash(paid(order))} · Saldo ${cash(balance(order))}</small></div><div class="field"><label for="pay-value">Valor recibido ahora *</label><input id="pay-value" name="valor" type="number" min="0" max="${balance(order)}" step="1" value="${balance(order)}" required></div><div class="field"><label for="pay-method">Medio de pago *</label><select id="pay-method" name="medio"><option value="">Selecciona</option><option>Efectivo</option><option>Transferencia</option><option>Tarjeta</option><option>Otro</option><option>Sin pago</option></select></div><div class="field wide"><label for="pay-note">Nota (opcional)</label><input id="pay-note" name="nota" maxlength="160" placeholder="Referencia o detalle del pago"></div><div class="field"><label for="next-service-km">Próximo mantenimiento (km)</label><input id="next-service-km" name="proximoKm" type="number" min="0" step="1" value="${nextServiceKm}" placeholder="Ej. 32.000"></div><div class="field"><label for="next-service-date">Próxima revisión por fecha</label><input id="next-service-date" name="proximaFecha" type="date" value="${nextServiceDate}"></div><div class="field wide"><small>La orden puede entregarse con saldo pendiente. El próximo mantenimiento quedará como recordatorio en el historial de la moto.</small></div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Confirmar entrega</button></div>`;
    modal.classList.add("open"); document.getElementById("cancel").onclick = closeModal;
    form.onsubmit = e => {
      e.preventDefault();
      if (findOrder(id) !== order || order.estado !== "Lista para entregar") { notify("La orden cambió. Ábrela de nuevo para registrar la entrega."); return; }
      const d = Object.fromEntries(new FormData(form)), value = paymentAmount(order, d, true);
      if (value === null) return;
      const now = new Date(), timestamp = now.toISOString();
      if (value > 0) appendPayment(order, value, d, timestamp);
      const bike = getMoto(order.motoId);
      if (bike) {
        bike.proximoMantenimientoKm = Number(d.proximoKm) || "";
        bike.proximoMantenimientoFecha = d.proximaFecha || "";
      }
      setOrderState(order, "Entregada", timestamp);
      order.entregada = timestamp;
      const quote = linkedQuote(order);
      if (quote) {
        quote.estado = "Entregada";
        quote.fechaEntrega = businessDate(now);
      }
      pauseWork(order, now.getTime());
      closeModal(); save(); render(); notify(balance(order) ? `Moto entregada. Saldo pendiente: ${cash(balance(order))}.` : value > 0 ? "Moto entregada y pago registrado." : "Moto entregada.");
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
    if (!root) return;
    const active = data.ordenes.filter(o => o.estado !== "Entregada").length;
    const stat = document.getElementById("active-orders-count"); if (stat) stat.textContent = `${active} órdenes activas`;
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
      let actions = "";
      if (o.estado === "Recibida" || o.estado === "Cotización rechazada") actions = `<button class="btn" data-order-quote="${esc(o.id)}">${o.estado === "Recibida" ? "Crear cotización" : "Crear nueva cotización"}</button>`;
      else if (o.estado === "Autorizada") actions = `<button class="btn" data-order-state="En reparación" data-order-id="${esc(o.id)}">Iniciar reparación</button>`;
      else if (o.estado === "En reparación" || o.estado === "Esperando repuesto") actions = `${o.estado === "En reparación" ? `<button class="btn light" data-work-timer="${esc(o.id)}">${o.trabajoIniciado ? "■ Pausar tiempo" : "▶ Iniciar tiempo"}</button>` : '<span class="badge">Tiempo pausado</span>'}<button class="btn light" data-order-diagnosis="${esc(o.id)}">${o.diagnostico?"Editar diagnóstico":"＋ Registrar diagnóstico"}</button><button class="btn light" data-used-part="${esc(o.id)}">＋ Registrar repuesto usado</button>${o.estado === "En reparación" ? `<button class="btn light" data-order-state="Esperando repuesto" data-order-id="${esc(o.id)}">Esperando repuesto</button><button class="btn" data-order-state="Lista para entregar" data-order-id="${esc(o.id)}">Marcar lista para entregar</button>` : `<button class="btn light" data-order-state="En reparación" data-order-id="${esc(o.id)}">Reanudar reparación</button>`}`;
      else if (o.estado === "Lista para entregar") actions = `<button class="btn light" data-order-whatsapp="${esc(o.id)}">Avisar por WhatsApp</button><button class="btn" data-deliver-order="${esc(o.id)}">Registrar pago y entregar</button>`; else if (o.estado === "Entregada") actions = `${balance(o) > 0 ? `<button class="btn" data-order-payment="${esc(o.id)}">Registrar abono</button>` : ""}<button class="btn light" data-followup="${esc(o.id)}">Seguimiento por WhatsApp</button>`;
      else if (o.estado === "Esperando aprobación") actions = '<small>Envía la cotización por WhatsApp y actualiza su estado cuando el cliente responda.</small>';
      const flow = historyChips(o);
      return `<article class="card order-card"><header class="order-head"><div><span class="order-number">${esc(o.num)}</span><h2>${esc(bikeName(o.motoId))}</h2><small>${esc(o.cliente)} · recibido ${date(businessDate(new Date(o.recibido)))}</small></div><span class="badge ${o.estado==="Entregada"?"":o.estado==="Lista para entregar"?"": "pending"}">${esc(o.estado)}</span></header><div class="order-flow" aria-label="Historial de estados">${flow}</div><div class="order-details"><p><b>Solicitud:</b> ${esc(o.motivo)}</p>${o.tecnico?`<p><b>Mecánico:</b> ${esc(o.tecnico)}</p>`:""}${o.tiempoTrabajoMs||o.trabajoIniciado?`<p><b>Tiempo de trabajo:</b> ${Math.floor(((Number(o.tiempoTrabajoMs)||0)+(o.trabajoIniciado?Math.max(0,Date.now()-Date.parse(o.trabajoIniciado)):0))/60000)} min</p>`:""}${o.kilometraje!==""?`<span>Kilometraje: ${Number(o.kilometraje).toLocaleString("es-CO")} km</span>`:""}${o.combustible?`<span>Combustible: ${esc(o.combustible)}</span>`:""}${o.observaciones?`<p><b>Ingreso:</b> ${esc(o.observaciones)}</p>`:""}${o.checklist?.length?`<p><b>Checklist de ingreso:</b> ${o.checklist.map((item)=>esc(typeof item==="string"?item:`${item.nombre}: ${item.estado}`)).join(" · ")}</p>`:""}${o.aceptacion?`<small>El cliente confirmó la revisión del estado de ingreso.</small>`:""}${o.firmaRecepcion?`<img class="signature-preview" src="${esc(o.firmaRecepcion)}" alt="Firma de recepción">`:""}${o.diagnostico?`<p><b>Diagnóstico:</b> ${esc(o.diagnostico)}</p><p><b>Trabajo:</b> ${esc(o.trabajo||"")}</p>`:""}${o.fotos?.length?`<div class="order-photos">${o.fotos.map((src,i)=>`<img src="${esc(src)}" alt="Foto ${i+1} del ingreso de ${esc(o.num)}">`).join("")}</div>`:""}${q?`<p><b>Cotización:</b> ${esc(q.num)} · ${esc(q.estado)} · ${cash(total(o))}</p>`:""}${used.length?`<div class="used-parts"><b>Repuestos usados</b>${used.map(p=>`<span>${esc(p.nombre)} × ${p.cantidad}</span>`).join("")}</div>`:""}${o.estado==="Entregada"?`<p><b>Pagado:</b> ${cash(paid(o))} · <b>Saldo:</b> ${cash(balance(o))}</p>${(o.pagos||[]).map(p=>`<small>${cash(p.valor)} · ${esc(p.medio)} · ${date(businessDate(new Date(p.fecha)))}</small>`).join("<br>")}`:""}</div><footer class="order-actions">${actions}${q?`<button class="text-button" data-print="${esc(q.id)}">Ver cotización PDF</button><button class="text-button" data-whatsapp="${esc(q.id)}">Enviar cotización</button><button class="text-button" data-request-approval="${esc(q.id)}">Solicitar aprobación</button>`:""}</footer></article>`;
    }).join("");
  }

  window.renderOrders = renderOrders;

  /** Synchronizes approval/rejection from a linked quote into its order state. */
  function syncOrderQuotes() {
    let changed = false;
    for (const o of data.ordenes) {
      const q = linkedQuote(o); if (!q) continue;
      if (o.estado === "Entregada" && q.estado !== "Entregada") {
        q.estado = "Entregada";
        q.fechaEntrega = o.entregada ? businessDate(new Date(o.entregada)) : businessDate();
        changed = true;
      }
      if (q.estado === "Aprobada" && o.estado === "Esperando aprobación") { setOrderState(o, "Autorizada"); changed = true; }
      if (q.estado === "Rechazada" && o.estado === "Esperando aprobación") { pauseWork(o); setOrderState(o, "Cotización rechazada"); changed = true; }
      if (q.estado === "Pendiente" && ["Autorizada", "En reparación"].includes(o.estado)) { pauseWork(o); setOrderState(o, "Esperando aprobación"); changed = true; }
    }
    return changed;
  }
  window.JBIKER_SYNC_ORDER_QUOTES = syncOrderQuotes;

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
      else if (q.estado === "Aprobada") { const b = document.createElement("button"); b.className="text-button"; b.dataset.createOrder=q.id; b.textContent="Convertir en orden de trabajo"; content.querySelector(".quote-actions")?.prepend(b); }
    }
  }

  root.addEventListener("click", e => {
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
      if (!order || !states.includes(next)) return;
      if (next === "Lista para entregar" && (!order.diagnostico || !order.trabajo)) { notify("Registra primero el diagnóstico y el trabajo realizado."); return; }
      if (["Esperando repuesto", "Lista para entregar"].includes(next)) pauseWork(order);
      if (setOrderState(order, next)) { save(); render(); notify(`${order.num}: ${order.estado}.`); }
      return;
    }
    const payment = e.target.closest("[data-order-payment]");
    if (payment) return addPaymentForm(payment.dataset.orderPayment);
    const diagnosis = e.target.closest("[data-order-diagnosis]"); if(diagnosis)return diagnosisForm(diagnosis.dataset.orderDiagnosis);
    const part = e.target.closest("[data-used-part]"); if (part) return addPartForm(part.dataset.usedPart);
    const deliver = e.target.closest("[data-deliver-order]"); if (deliver) return deliveryForm(deliver.dataset.deliverOrder);
    const whatsApp = e.target.closest("[data-order-whatsapp]"); if (whatsApp) { const o=findOrder(whatsApp.dataset.orderWhatsapp), phone=String(o?.telefono||"").replace(/\D/g,""); if(!phone){notify("Agrega el teléfono del cliente en la ficha de la moto para enviar el aviso.");return;} const full=phone.length===10?"57"+phone:phone, text=`Hola ${o.cliente}, tu moto ${bikeName(o.motoId)} ya está lista para entregar en J Biker.`; window.open(`https://wa.me/${full}?text=${encodeURIComponent(text)}`,"_blank","noopener"); }
  });
  document.addEventListener("click", e => { const follow=e.target.closest("[data-followup]"); if(follow){const o=findOrder(follow.dataset.followup),m=o&&getMoto(o.motoId);if(o){const phone=String(o.telefono||m?.telefono||"").replace(/\D/g,"");const destination=phone.length===10?"57"+phone:phone;const message=`Hola ${o.cliente}, queremos saber cómo quedó tu moto ${m?.placa||""} después del servicio en JBiker. Si necesitas algo, estamos atentos.`;window.open(destination?`https://wa.me/${destination}?text=${encodeURIComponent(message)}`:`https://wa.me/?text=${encodeURIComponent(message)}`,"_blank","noopener");}return;} const receive=e.target.closest("[data-receive]"); if(receive)return receiveForm(); const create=e.target.closest("[data-create-order]"); if(create) createOrderFromQuote(create.dataset.createOrder); });
  searchInput?.addEventListener("input", renderOrders);
  window.JBIKER_RECEIVE_APPOINTMENT = receiveForm;
  renderOrders(); decorateQuotes();
})();
