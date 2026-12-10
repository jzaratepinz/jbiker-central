/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * Agenda, service history, maintenance reminders, inventory purchases,
 * expenses, cash overview, quote approval messages and data backups.
 * Reads and writes the shared data model; cloud-sync.js persists signed-in changes to Neon.
 */
(() => {
  data.citas = Array.isArray(data.citas) ? data.citas : [];
  data.gastos = Array.isArray(data.gastos) ? data.gastos : [];
  data.compras = Array.isArray(data.compras) ? data.compras : [];
  data.movimientosInventario = Array.isArray(data.movimientosInventario)
    ? data.movimientosInventario
    : [];
  data.serviciosFrecuentes = Array.isArray(data.serviciosFrecuentes) && data.serviciosFrecuentes.length
    ? data.serviciosFrecuentes
    : [
        { nombre: "Cambio de aceite", tipo: "mano_obra", conceptos: [{ concepto: "Servicio cambio de aceite", tipo: "mano_obra", cantidad: 1, valor: 0 }, { concepto: "Aceite 10W-40", tipo: "repuesto", cantidad: 1, valor: 0 }] },
        { nombre: "Mantenimiento preventivo", tipo: "mano_obra", conceptos: [{ concepto: "Mano de obra mantenimiento preventivo", tipo: "mano_obra", cantidad: 1, valor: 0 }, { concepto: "Filtro de aceite", tipo: "repuesto", cantidad: 1, valor: 0 }] },
        { nombre: "Kit de arrastre", tipo: "mano_obra", conceptos: [{ concepto: "Instalación kit de arrastre", tipo: "mano_obra", cantidad: 1, valor: 0 }, { concepto: "Kit de arrastre", tipo: "repuesto", cantidad: 1, valor: 0 }] },
        { nombre: "Revisión de frenos", tipo: "mano_obra", conceptos: [{ concepto: "Inspección y ajuste de frenos", tipo: "mano_obra", cantidad: 1, valor: 0 }] },
      ];

  const esc = escapeHtml;
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const today = () => businessDate();
  const operationDay=value=>String(value||"").includes("T")&&Number.isFinite(Date.parse(value))?businessDate(new Date(value)):String(value||"").slice(0,10);
  /** Normalizes a Colombian mobile number and opens a prefilled WhatsApp message. */
  function openWhatsApp(phone, message) {
    const destination=whatsappRecipient(phone);
    if(!destination){notify("Agrega un teléfono válido para abrir WhatsApp.");return false;}
    window.open(`https://wa.me/${destination}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    return true;
  }
  const orderById = (id) => data.ordenes?.find((order) => order.id === id);
  const orderTotal = (order) => {
    const quote = data.cotizaciones.find(
      (item) => item.id === order.cotizacionId || item.ordenId === order.id,
    );
    return quote ? quoteTotal(quote) : Number(order.total || 0);
  };

  /** Opens a form inside the shared dialog and wires a validated submit action. */
  function showForm(title, body, onSubmit) {
    const dialogTitle = $("#modal-title");
    const form = $("#form");
    dialogTitle.textContent = title;
    form.className = "form";
    form.innerHTML = `${body}<div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">Guardar</button></div>`;
    $("#cancel").onclick = closeModal;
    form.onsubmit = (event) => {
      event.preventDefault();
      onSubmit(new FormData(form), form);
    };
    $("#bg").classList.add("open");
  }

  /** Formats a local date for input defaults without UTC day shifts. */
  const dateAfter = (days) => businessDate(new Date(), days);

  const isPendingAppointment=status=>["Programada","Confirmada"].includes(status);
  const appointmentHasOrder=id=>data.ordenes.some(order=>order.citaId===id);
  function appointmentConflicts(appointment,ignoredId){
    const mechanic=String(appointment.tecnico||"").trim().toLowerCase();
    return data.citas.some(item=>item.id!==ignoredId&&isPendingAppointment(item.estado)&&item.fecha===appointment.fecha&&item.hora===appointment.hora
      &&(Boolean(appointment.motoId)&&item.motoId===appointment.motoId||Boolean(mechanic)&&String(item.tecnico||"").trim().toLowerCase()===mechanic));
  }
  /** Adds an appointment to the workshop calendar. */
  function appointmentForm(id = "") {
    const existing = id ? data.citas.find(item => item.id === id) : null;
    if(id&&(!existing||!isPendingAppointment(existing.estado)||appointmentHasOrder(id)))return;
    const bikes = data.motos
      .map((bike) => `<option value="${esc(bike.id)}">${esc(bike.placa)} · ${esc(bike.marca)} ${esc(bike.modelo)}</option>`)
      .join("");
    showForm(
      existing ? "Reprogramar cita" : "Agendar cita",
      `<div class="field"><label for="appointment-date">Fecha *</label><input id="appointment-date" name="fecha" type="date" value="${today()}" required></div>
       <div class="field"><label for="appointment-time">Hora *</label><input id="appointment-time" name="hora" type="time" value="09:00" required></div>
       <div class="field wide"><label for="appointment-bike">Moto registrada (opcional)</label><select id="appointment-bike" name="motoId"><option value="">Sin seleccionar</option>${bikes}</select></div>
       <div class="field"><label for="appointment-client">Cliente *</label><input id="appointment-client" name="cliente" required maxlength="100"></div>
       <div class="field"><label for="appointment-phone">Teléfono</label><input id="appointment-phone" name="telefono" type="tel" maxlength="24"></div>
       <div class="field wide"><label for="appointment-reason">Motivo de la cita *</label><textarea id="appointment-reason" name="motivo" required maxlength="350" rows="3"></textarea></div>
       <div class="field wide"><label for="appointment-tech">Mecánico asignado</label><input id="appointment-tech" name="tecnico" maxlength="80"></div>`,
      (formData) => {
        const appointment = Object.fromEntries(formData);
        if(appointmentConflicts(appointment,existing?.id)){notify("Ya hay una cita a esa hora para esa moto o mecánico.");return;}
        if (existing) Object.assign(existing, appointment);
        else data.citas.push({ ...appointment, id: crypto.randomUUID(), estado: "Programada", creada: new Date().toISOString() });
        save();
        closeModal();
        render();
        notify(existing ? "Cita actualizada." : "Cita agendada.");
      },
    );

    if (existing) {
      const form = $("#form");
      for (const name of ["fecha", "hora", "motoId", "cliente", "telefono", "motivo", "tecnico"]) form.elements[name].value = existing[name] || "";
    }
    $("#appointment-bike").onchange = (event) => {
      const bike = getMoto(event.target.value);
      if (!bike) return;
      $("#appointment-client").value = bike.cliente || "";
      $("#appointment-phone").value = bike.telefono || "";
    };
  }

  /** Records an operating expense without mixing it with inventory purchases. */
  function expenseForm() {
    showForm(
      "Registrar gasto",
      `<div class="field"><label for="expense-date">Fecha *</label><input id="expense-date" name="fecha" type="date" value="${today()}" required></div>
       <div class="field"><label for="expense-category">Categoría *</label><select id="expense-category" name="categoria" required><option>Arriendo</option><option>Servicios</option><option>Herramientas</option><option>Nómina</option><option>Transporte</option><option>Otro</option></select></div>
       <div class="field"><label for="expense-value">Valor (COP) *</label><input id="expense-value" name="valor" type="number" min="1" step="1" required></div>
       <div class="field"><label for="expense-method">Medio de pago</label><select id="expense-method" name="medio"><option>Efectivo</option><option>Transferencia</option><option>Tarjeta</option><option>Otro</option></select></div>
       <div class="field wide"><label for="expense-note">Detalle *</label><input id="expense-note" name="detalle" maxlength="180" required></div>`,
      (formData) => {
        data.gastos.push({ id: crypto.randomUUID(), ...Object.fromEntries(formData) });
        save();
        closeModal();
        renderOperations();
        notify("Gasto registrado.");
      },
    );
  }

  /** Registers stock received from a supplier and updates average purchase cost. */
  function purchaseForm() {
    if (!data.partes.length) {
      notify("Registra primero los repuestos que vas a comprar.");
      go("repuestos");
      return;
    }
    const options = data.partes
      .map((part) => `<option value="${esc(part.id)}">${esc(part.nombre)} · ${esc(part.stock)} disponibles</option>`)
      .join("");
    showForm(
      "Registrar compra de repuestos",
      `<div class="field wide"><label for="purchase-part">Repuesto *</label><select id="purchase-part" name="parteId" required>${options}</select></div>
       <div class="field"><label for="purchase-qty">Unidades *</label><input id="purchase-qty" name="cantidad" type="number" min="1" step="1" value="1" required></div>
       <div class="field"><label for="purchase-cost">Costo unitario (COP) *</label><input id="purchase-cost" name="costo" type="number" min="0" step="1" required></div>
       <div class="field"><label for="purchase-date">Fecha *</label><input id="purchase-date" name="fecha" type="date" value="${today()}" required></div>
       <div class="field"><label for="purchase-supplier">Proveedor</label><input id="purchase-supplier" name="proveedor" maxlength="100"></div>
       <div class="field"><label for="purchase-status">Estado *</label><select id="purchase-status" name="estado"><option>Recibido</option><option>Pedido al proveedor</option></select></div>
       <div class="field"><label for="purchase-eta">Llegada estimada</label><input id="purchase-eta" name="llegadaEstimada" type="date"></div>`,
      (formData) => {
        const purchase = Object.fromEntries(formData);
        const part = data.partes.find((item) => item.id === purchase.parteId);
        const quantity = Number(purchase.cantidad);
        const unitCost = Number(purchase.costo);
        if (!part || quantity < 1 || unitCost < 0) return;
        purchase.id = crypto.randomUUID();
        purchase.cantidad = quantity;
        purchase.costo = unitCost;
        purchase.total = quantity * unitCost;
        data.compras.push(purchase);
        if (purchase.estado === "Recibido") receivePurchase(purchase, part);
        save();
        closeModal();
        render();
        renderOperations();
        notify(purchase.estado === "Recibido" ? `${quantity} unidades agregadas al inventario.` : "Pedido guardado como pendiente; aún no suma existencias.");
      },
    );
  }

  /** Applies inventory and weighted cost only when a supplier order arrives. */
  function receivePurchase(purchase, part) {
    if (!purchase || !part || purchase.estado === "Recibido" && purchase.recibido) return;
    const oldQuantity = Number(part.stock) || 0;
    const oldCost = Number(part.costoPromedio) || 0;
    const quantity = Number(purchase.cantidad) || 0;
    part.costoPromedio = Math.round((oldQuantity * oldCost + quantity * Number(purchase.costo || 0)) / Math.max(1, oldQuantity + quantity));
    part.stock = oldQuantity + quantity;
    purchase.estado = "Recibido";
    purchase.recibido = new Date().toISOString();
    data.movimientosInventario.push({ id: crypto.randomUUID(), parteId: part.id, nombre: part.nombre, tipo: "Compra", cantidad: quantity, fecha: purchase.recibido, detalle: purchase.proveedor ? `Proveedor: ${purchase.proveedor}` : "Compra recibida" });
  }

  const BACKUP_FORMAT = "jbiker-central-backup";
  const BACKUP_VERSION = 1;
  const BACKUP_LISTS = {
    motos: "Motos", partes: "Repuestos", cotizaciones: "Cotizaciones", ordenes: "Órdenes",
    citas: "Citas", gastos: "Gastos", compras: "Compras", movimientosInventario: "Movimientos de inventario", serviciosFrecuentes: "Plantillas",
  };
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const isId = value => typeof value === "string" && value.trim() && value.length <= 200;
  const isDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const isInstant = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && isDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
  const optionalInstant = value => value === undefined || value === "" || isInstant(value);
  const optionalObjects = value => value === undefined || Array.isArray(value) && value.every(isRecord);
  const isImage = value => typeof value === "string" && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value);

  /** Validates full copies before anyone can apply them. No writes occur in preview. */
  function validateBackup(document) {
    if (!isRecord(document)) throw new Error("El archivo no es una copia de JBiker.");
    const legacy = !Object.hasOwn(document, "format") && !Object.hasOwn(document, "schemaVersion");
    if (!legacy && (document.format !== BACKUP_FORMAT || document.schemaVersion !== BACKUP_VERSION)) throw new Error("La versión de esta copia no es compatible.");
    const source = legacy ? document : document.data;
    if (!isRecord(source)) throw new Error("La copia no contiene los datos del taller.");
    const snapshot = {}, ids = {};
    for (const [key, label] of Object.entries(BACKUP_LISTS)) {
      if (!Object.hasOwn(source, key) || !Array.isArray(source[key])) throw new Error(`Copia incompleta: falta la lista «${label}».`);
      ids[key] = new Set();
      for (const row of source[key]) {
        if (!isRecord(row)) throw new Error(`Hay registros inválidos en «${label}».`);
        if (key === "serviciosFrecuentes") {
         if (typeof row.nombre !== "string" || !Array.isArray(row.conceptos) || !row.conceptos.every(isRecord)) throw new Error("Hay una plantilla inválida.");
        } else {
         if (!isId(row.id) || ids[key].has(row.id)) throw new Error(`Hay identificadores inválidos o repetidos en «${label}».`);
         ids[key].add(row.id);
        }
      }
      snapshot[key] = source[key];
    }
    const check = (key, validator) => {
      if (!snapshot[key].every(validator)) throw new Error(`Hay campos inválidos en «${BACKUP_LISTS[key]}».`);
    };
    check("cotizaciones", q => isDate(q.fecha) && typeof q.num === "string" && optionalObjects(q.lineas) && optionalObjects(q.adicionales));
    check("ordenes", o => isInstant(o.recibido) && optionalInstant(o.entregada) && optionalInstant(o.trabajoIniciado) && typeof o.estado === "string" && typeof o.num === "string" && optionalObjects(o.pagos) && (o.pagos || []).every(p => isInstant(p.fecha) && Number.isFinite(Number(p.valor))) && optionalObjects(o.repuestosUsados) && optionalObjects(o.historialEstados) && (o.checklist === undefined || Array.isArray(o.checklist) && o.checklist.every(x => typeof x === "string")) && (o.fotos === undefined || Array.isArray(o.fotos) && o.fotos.every(isImage)) && (!o.firmaRecepcion || isImage(o.firmaRecepcion)));
    check("citas", c => isDate(c.fecha) && typeof c.hora === "string" && typeof c.cliente === "string");
    check("gastos", g => isDate(g.fecha));
    check("compras", c => isDate(c.fecha) && optionalInstant(c.recibido));
    check("movimientosInventario", m => isInstant(m.fecha));
    let links = 0;
    for (const [key, field, target] of [["cotizaciones","moto","motos"],["cotizaciones","ordenId","ordenes"],["ordenes","motoId","motos"],["ordenes","cotizacionId","cotizaciones"],["ordenes","citaId","citas"],["citas","motoId","motos"],["compras","parteId","partes"],["movimientosInventario","parteId","partes"]]) {
      for (const row of snapshot[key]) {
        if (!row[field]) continue;
        if (!isId(row[field])) throw new Error("La copia contiene un vínculo inválido.");
        if (!ids[target].has(row[field])) links++;
      }
    }
    return { snapshot, legacy, links };
  }
  const backupText = () => JSON.stringify(Object.fromEntries(Object.keys(BACKUP_LISTS).map(key => [key, data[key]])));
  const canRestore = () => window.JBIKER_BACKUP_RESTORE_SUPPORTED?.() === true && typeof window.JBIKER_RESTORE_SNAPSHOT === "function";
  function exportBackup(text = backupText()) {
    const copy = { format: BACKUP_FORMAT, schemaVersion: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: JSON.parse(text) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(copy)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = `jbiker-respaldo-${today()}.json`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function backupForm() {
    let candidate = null, copied = null, selection = 0, busy = false;
    showForm("Respaldo de datos", `<div class="field wide"><p>El JSON incluye los datos y plantillas que ves en este dispositivo. Contiene información del taller y sus clientes.</p><button type="button" class="btn light" id="export-backup">Descargar copia actual</button></div><div class="field wide"><label for="import-backup">Elegir JSON para revisar</label><input id="import-backup" type="file" accept=".json,application/json"><small>La vista previa no cambia datos. Restaurar reemplaza los datos compartidos de todos los dispositivos y requiere al administrador principal.</small></div><div class="wide" id="backup-preview" hidden></div><p class="wide" id="backup-status" role="status"></p>`, async () => {
      if (!candidate || busy) return;
      if (!canRestore()) { status.textContent = "Se requiere cuenta principal, conexión y sincronización sin conflictos."; return; }
      if (copied !== backupText()) { status.textContent = "Descarga una copia actual antes de restaurar."; download.focus(); return; }
      if (!confirm("¿Guardaste la copia actual y confirmas reemplazar los datos compartidos de todo el taller?" + (candidate.links ? " La copia contiene vínculos sin registro." : ""))) return;
      busy = true; submit.disabled = input.disabled = download.disabled = true;
      status.textContent = "Confirmando restauración en la nube…";
      try {
        await window.JBIKER_RESTORE_SNAPSHOT(candidate.snapshot);
        if (input.isConnected) closeModal();
        notify("Copia restaurada y sincronizada para el taller.");
      } catch (error) {
        status.textContent = error.message || "No se pudo confirmar la restauración.";
      } finally {
        busy = false; submit.disabled = !candidate; input.disabled = download.disabled = false;
      }
    });
    const input = $("#import-backup"), submit = $("#form .actions .btn:not(.light)"), download = $("#export-backup"), preview = $("#backup-preview"), status = $("#backup-status");
    submit.textContent = "Restaurar datos compartidos";
    submit.disabled = true;
    download.onclick = () => {
      try { const text = backupText(); exportBackup(text); copied = text; status.textContent = "Se inició la descarga. Guarda la copia en un lugar seguro."; }
      catch { status.textContent = "No se pudo descargar la copia. No continúes con la restauración."; }
    };
    input.onchange = async () => {
      const request = ++selection, file = input.files?.[0];
      candidate = null; submit.disabled = true; preview.hidden = true; preview.replaceChildren();
      if (!file) { status.textContent = ""; return; }
      status.textContent = "Validando la copia…";
      try {
        if (!file.size || file.size > 20 * 1024 * 1024) throw new Error("Selecciona un archivo JSON de máximo 20 MB.");
        const text = await file.text();
        if (request !== selection || !input.isConnected) return;
        let payload; try { payload = JSON.parse(text); } catch { throw new Error("El archivo no se pudo leer como JSON."); }
        candidate = validateBackup(payload);
        const list = document.createElement("ul");
        for (const [key, label] of Object.entries(BACKUP_LISTS)) {
         const item = document.createElement("li"); item.textContent = `${label}: ${candidate.snapshot[key].length}`; list.append(item);
        }
        const heading = document.createElement("strong"); heading.textContent = "Vista previa";
        preview.append(heading, list);
        if (candidate.legacy || candidate.links) {
         const warning = document.createElement("p");
         warning.textContent = [candidate.legacy ? "Copia completa en formato anterior." : "", candidate.links ? `Vínculos sin registro: ${candidate.links}. Se preservarán tal como están.` : ""].filter(Boolean).join(" ");
         preview.append(warning);
        }
        preview.hidden = false; submit.disabled = !canRestore();
        status.textContent = canRestore() ? "Descarga una copia de los datos actuales antes de restaurar." : "Esta sesión no puede restaurar datos compartidos.";
      } catch (error) {
        if (request === selection && input.isConnected) status.textContent = error.message;
      }
    };
  }

  /** Builds an agenda sorted by date/time with simple status controls. */
  function renderAgenda() {
    const host = $("#appointments-list");
    if (!host) return;
    if (!canUseView("agenda")) { host.replaceChildren(); return; }
    const records = data.citas
      .slice()
      .sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`));
    host.innerHTML = records.length
      ? records.map((appointment) => {
          const bike = getMoto(appointment.motoId);
          const linked=appointmentHasOrder(appointment.id);
          return `<article class="card ops-card"><div class="ops-card-head"><div><b>${esc(appointment.fecha)} · ${esc(appointment.hora)}</b><h3>${esc(appointment.cliente)}</h3><small>${bike ? `${esc(bike.placa)} · ` : ""}${esc(appointment.motivo)}</small></div><span class="badge ${appointment.estado === "Programada" ? "pending" : ""}">${esc(appointment.estado)}</span></div><div class="ops-card-actions"><small>${esc(appointment.telefono || "Sin teléfono")}${appointment.tecnico ? ` · Mecánico: ${esc(appointment.tecnico)}` : ""}</small><select aria-label="Estado de cita" data-appointment-state="${esc(appointment.id)}" ${linked?"disabled":""}><option ${appointment.estado === "Programada" ? "selected" : ""}>Programada</option><option ${appointment.estado === "Confirmada" ? "selected" : ""}>Confirmada</option><option ${appointment.estado === "Atendida" ? "selected" : ""}>Atendida</option><option ${appointment.estado === "Cancelada" ? "selected" : ""}>Cancelada</option></select>${!linked&&isPendingAppointment(appointment.estado)? `<button class="btn light" data-reschedule="${esc(appointment.id)}">Reprogramar</button><button class="btn light" data-remind-appointment="${esc(appointment.id)}">Recordar por WhatsApp</button><button class="btn light" data-receive-appointment="${esc(appointment.id)}">Recibir esta moto</button>` : ""}${linked?'<small>Cita vinculada a una orden</small>':`<button class="text-button" data-delete-appointment="${esc(appointment.id)}">Eliminar</button>`}</div></article>`;
        }).join("")
      : '<div class="card ops-empty">No hay citas. Usa “Agendar cita” para organizar el ingreso de una moto.</div>';
  }

  // Each visit belongs to a stable motorcycle ID, including after a plate edit.
  const receivedTime = order => Date.parse(order.recibido) || 0;
  const bikeOrders = bikeId => (data.ordenes || [])
    .filter(order => order.motoId === bikeId)
    .sort((a, b) => receivedTime(b) - receivedTime(a));
  const visitDate = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota", day: "numeric", month: "short", year: "numeric",
  });
  const historyDialog = $("#bike-history-dialog");
  const historyBody = $("#bike-history-body");
  let historyBikeId = null;

  /** Presents a single bike's visits without changing the list or its search filter. */
  function renderBikeHistory() {
    const bike = getMoto(historyBikeId);
    if (!bike || !canUseView("motos") || !canUseView("historial")) {
      if (historyDialog.open) historyDialog.close();
      return false;
    }
    const orders = bikeOrders(bike.id);
    const rows = orders.map(order => {
      const timestamp = receivedTime(order);
      const km = order.kilometraje;
      const mileage = km !== "" && km != null && Number.isFinite(Number(km))
        ? `${Number(km).toLocaleString("es-CO")} km` : "Kilometraje no registrado";
      return `<li class="bike-visit">
        <p class="bike-visit-meta">${esc(order.num || "Orden")} · ${timestamp ? esc(visitDate.format(timestamp)) : "Fecha no registrada"}</p>
        <h4>${esc(order.diagnostico || order.motivo || order.trabajo || "Sin detalle registrado")}</h4>
        <div class="bike-visit-bottom"><span>${esc(mileage)}</span><span class="bike-visit-status ${order.estado === "Entregada" ? "delivered" : ""}">${esc(order.estado || "Sin estado")}</span></div>
      </li>`;
    }).join("");
    historyBody.innerHTML = `<div class="bike-history-summary">
      <h3>${esc(bike.placa)}</h3><span class="bike-visit-status">${orders.length} ${orders.length === 1 ? "ingreso" : "ingresos"}</span>
      <p>${esc([bike.marca, bike.linea || bike.modelo].filter(Boolean).join(" "))}${bike.cliente ? `<br>${esc(bike.cliente)}` : ""}</p>
    </div>
    <div class="bike-history-list-head"><h3>Visitas al taller</h3>${orders.length > 1 ? "<small>Más reciente primero</small>" : ""}</div>
    ${rows ? `<ol class="bike-visit-list">${rows}</ol>` : '<p class="bike-visit">Aún no hay ingresos para esta moto.</p>'}`;
    return true;
  }

  function openBikeHistory(id, trigger) {
    if (historyDialog.open || !$("#v-motos").classList.contains("active")) return;
    historyBikeId = id;
    if (!renderBikeHistory()) { historyBikeId = null; return; }
    trigger.closest(".bike-row")?.classList.add("bike-history-selected");
    historyDialog.showModal();
    historyDialog.scrollTop = 0;
  }

  $(".bike-history-close", historyDialog).addEventListener("click", () => historyDialog.close());
  historyDialog.addEventListener("close", () => {
    const id = historyBikeId;
    historyBikeId = null;
    historyBody.replaceChildren();
    $(".bike-history-selected")?.classList.remove("bike-history-selected");
    if ($("#v-motos").classList.contains("active") && !$("#app-shell").hidden) {
      ($$("[data-bike-history]").find(button => button.dataset.bikeHistory === id) || $("#find-bike")).focus({ preventScroll: true });
    }
  });
  new MutationObserver(() => {
    if ($("#app-shell").hidden && historyDialog.open) historyDialog.close();
  }).observe($("#app-shell"), { attributes: true, attributeFilter: ["hidden"] });

  /** Shows service history by motorcycle and highlights due maintenance reminders. */
  function renderHistory() {
    const host = $("#history-list");
    if (!host) return;
    if (!canUseView("historial")) { host.replaceChildren(); return; }
    const query = ($("#history-search")?.value || "").toLowerCase().trim();
    const bikes = data.motos.filter((bike) =>
      [bike.placa, bike.marca, bike.modelo, bike.cliente].join(" ").toLowerCase().includes(query),
    );
    host.innerHTML = bikes.length
      ? bikes.map((bike) => {
          const orders = bikeOrders(bike.id);
          const dueKm = Number(bike.proximoMantenimientoKm) || 0;
          const currentKm = Number(bike.kilometrajeActual) || 0;
          const dueDate = bike.proximoMantenimientoFecha || "";
          const due = (dueKm && currentKm >= dueKm - 500) || (dueDate && dueDate <= dateAfter(14));
          const reminder = bike.proximoMantenimientoKm || bike.proximoMantenimientoFecha
            ? `<p class="maintenance-note ${due ? "maintenance-due" : ""}"><b>${due ? "Mantenimiento próximo" : "Próximo mantenimiento"}:</b> ${dueKm ? `${esc(dueKm.toLocaleString("es-CO"))} km` : ""}${dueKm && dueDate ? " · " : ""}${dueDate ? esc(date(dueDate)) : ""}</p>`
            : "";
          const serviceRows = orders.length
            ? orders.map((order) => `<li><b>${esc(receivedTime(order)?visitDate.format(receivedTime(order)):"Fecha no registrada")}</b> · ${esc(order.num)} · ${esc(order.estado)}${order.kilometraje != null && order.kilometraje !== "" && Number.isFinite(Number(order.kilometraje)) ? ` · ${Number(order.kilometraje).toLocaleString("es-CO")} km` : ""}<br><span>${esc(order.diagnostico || order.motivo || "Sin diagnóstico registrado")}</span>${orderTotal(order) ? ` · ${cash(orderTotal(order))}` : ""}</li>`).join("")
            : "<li>Aún no tiene órdenes de servicio.</li>";
          const maintenanceAction = due && bike.telefono ? `<button class="btn light" data-maintenance-whatsapp="${esc(bike.id)}">Recordar mantenimiento por WhatsApp</button>` : "";
          return `<details class="card history-card"><summary><b>${esc(bike.placa)} · ${esc(bike.marca)} ${esc(bike.modelo)}</b><small>${esc(bike.cliente)} · ${orders.length} servicios</small></summary><div class="history-content">${reminder}<ul>${serviceRows}</ul><div class="ops-actions">${maintenanceAction}<button class="text-button" data-history-reminder="${esc(bike.id)}">Editar próximo mantenimiento</button></div></div></details>`;
        }).join("")
      : '<div class="card ops-empty">No hay motos que coincidan con esa búsqueda.</div>';
  }

  /** Lets the administrator set the next mileage/date maintenance reminder. */
  function maintenanceForm(bikeId) {
    const bike = getMoto(bikeId);
    if (!bike) return;
    showForm(
      `Próximo mantenimiento · ${bike.placa}`,
      `<div class="field"><label for="next-km">Recordatorio por kilometraje</label><input id="next-km" name="km" type="number" min="0" step="100" value="${esc(bike.proximoMantenimientoKm || "")}" placeholder="Ej. 32.000"></div>
       <div class="field"><label for="next-date">Recordatorio por fecha</label><input id="next-date" name="fecha" type="date" value="${esc(bike.proximoMantenimientoFecha || "")}"></div>`,
      (formData) => {
        bike.proximoMantenimientoKm = Number(formData.get("km")) || "";
        bike.proximoMantenimientoFecha = formData.get("fecha") || "";
        save();
        closeModal();
        renderOperations();
        notify("Recordatorio actualizado.");
      },
    );
  }

  const financeFilter = { from: "", to: "", type: "all" };
  function financeMovements() {
    return [
      ...data.gastos.map(item => ({ fecha: operationDay(item.fecha), tipo: "Gasto", detalle: `${item.categoria} · ${item.detalle}`, valor: -Number(item.valor || 0) })),
      ...data.compras.filter(item => item.estado !== "Pedido al proveedor").map(item => ({ fecha: operationDay(item.recibido || item.fecha), tipo: "Compra recibida", detalle: `${data.partes.find(part => part.id === item.parteId)?.nombre || "Repuesto"}${item.proveedor ? ` · ${item.proveedor}` : ""}`, valor: -Number(item.total || 0) })),
      ...data.ordenes.flatMap(order => (order.pagos || []).map(payment => ({ fecha: operationDay(payment.fecha), tipo: "Pago recibido", detalle: `${order.num} · ${order.cliente} · ${payment.medio}`, valor: Number(payment.valor || 0) }))),
    ].filter(item => (!financeFilter.from || item.fecha >= financeFilter.from) && (!financeFilter.to || item.fecha <= financeFilter.to) && (financeFilter.type === "all" || item.tipo === financeFilter.type)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  /** Summarizes collected payments, expenses and stock purchases as cash movement. */
  function renderFinance() {
    const host = $("#finance-content");
    if (!host) return;
    if (!canUseView("finanzas")) { host.replaceChildren(); return; }
    const recent = financeMovements();
    const sum = type => recent.filter(row => row.tipo === type).reduce((total, row) => total + row.valor, 0);
    const paid = sum("Pago recibido"), expenses = -sum("Gasto"), purchases = -sum("Compra recibida");
    const pendingPurchases = data.compras.filter(item => item.estado === "Pedido al proveedor");
    const balance = paid - expenses - purchases;
    const laborRevenue = (data.ordenes || []).reduce((sum, order) => {
      const quote = data.cotizaciones.find((item) => item.id === order.cotizacionId || item.ordenId === order.id);
      return sum + (quote?.lineas || []).filter((line) => line.tipo === "mano_obra").reduce((subtotal, line) => subtotal + Number(line.cantidad || 1) * Number(line.valor || 0), 0);
    }, 0);
    const partsCost = (data.ordenes || []).flatMap((order) => order.repuestosUsados || []).reduce((sum, part) => sum + Number(part.costoUnitario || 0) * Number(part.cantidad || 0), 0);
    const commissions = (data.ordenes || []).reduce((sum, order) => {
      const quote = data.cotizaciones.find((item) => item.id === order.cotizacionId || item.ordenId === order.id);
      const labor = (quote?.lineas || []).filter((line) => line.tipo === "mano_obra").reduce((subtotal, line) => subtotal + Number(line.cantidad || 1) * Number(line.valor || 0), 0);
      return sum + labor * Number(order.comisionPct || 0) / 100;
    }, 0);
    host.innerHTML = `<div class="toolbar finance-filters"><label>Desde <input type="date" data-finance-filter="from" value="${esc(financeFilter.from)}"></label><label>Hasta <input type="date" data-finance-filter="to" value="${esc(financeFilter.to)}"></label><label>Movimiento <select data-finance-filter="type"><option value="all">Todos</option>${["Pago recibido", "Gasto", "Compra recibida"].map(type => `<option ${financeFilter.type === type ? "selected" : ""}>${type}</option>`).join("")}</select></label></div><div class="ops-stats"><article class="stat"><label>Pagos recibidos</label><b>${cash(paid)}</b></article><article class="stat"><label>Gastos registrados</label><b>${cash(expenses)}</b></article><article class="stat"><label>Compras recibidas</label><b>${cash(purchases)}</b></article><article class="stat"><label>Flujo neto registrado</label><b>${cash(balance)}</b></article><article class="stat"><label>Mano de obra cotizada · histórico</label><b>${cash(laborRevenue)}</b></article><article class="stat"><label>Comisiones estimadas · histórico</label><b>${cash(commissions)}</b></article><article class="stat"><label>Repuestos usados · histórico</label><b>${cash(partsCost)}</b></article></div><p class="local-data-note">Mano de obra se calcula desde conceptos clasificados en cotizaciones. Comisiones solo se estiman cuando la orden tiene un porcentaje asignado. Los reportes son operativos, no contables ni fiscales.</p><div class="ops-actions"><button class="btn" data-expense>＋ Registrar gasto</button><button class="btn light" data-purchase>＋ Registrar compra o pedido</button><button class="btn light" data-backup>Respaldo de datos</button></div>${pendingPurchases.length ? `<article class="card ops-table-wrap"><h2>Pedidos de repuestos pendientes</h2><div class="table"><table><thead><tr><th>Repuesto</th><th>Cantidad</th><th>Proveedor</th><th>Llegada estimada</th><th>Total</th><th>Acción</th></tr></thead><tbody>${pendingPurchases.map((item) => `<tr><td>${esc(data.partes.find((part) => part.id === item.parteId)?.nombre || "Repuesto")}</td><td>${Number(item.cantidad)}</td><td>${esc(item.proveedor || "—")}</td><td>${esc(item.llegadaEstimada || "—")}</td><td>${cash(item.total)}</td><td><button class="text-button" data-receive-purchase="${esc(item.id)}">Marcar recibido</button></td></tr>`).join("")}</tbody></table></div></article>` : ""}<article class="card ops-table-wrap"><h2>Movimientos recientes</h2><div class="table"><table><thead><tr><th>Fecha</th><th>Tipo</th><th>Detalle</th><th>Valor</th></tr></thead><tbody>${recent.map((item) => `<tr><td>${esc(operationDay(item.fecha))}</td><td>${esc(item.tipo)}</td><td>${esc(item.detalle)}</td><td>${item.valor < 0 ? "−" : ""}${cash(Math.abs(item.valor))}</td></tr>`).join("") || '<tr><td colspan="4">Sin movimientos.</td></tr>'}</tbody></table></div></article><article class="card ops-table-wrap"><h2>Movimientos de inventario</h2><div class="table"><table><thead><tr><th>Fecha</th><th>Repuesto</th><th>Movimiento</th><th>Unidades</th><th>Detalle</th></tr></thead><tbody>${data.movimientosInventario.slice().reverse().slice(0, 40).map((item) => `<tr><td>${esc(operationDay(item.fecha))}</td><td>${esc(item.nombre)}</td><td>${esc(item.tipo)}</td><td>${["Consumo", "Ajuste de salida"].includes(item.tipo) ? "−" : "+"}${Number(item.cantidad || 0)}</td><td>${esc(item.detalle || "")}</td></tr>`).join("") || '<tr><td colspan="5">Sin movimientos de inventario registrados.</td></tr>'}</tbody></table></div></article>`;
  }

  /** Renders a stage summary that opens the existing orders list filtered by state. */
  function renderBoard() {
    const host = $("#workboard");
    if (!host) return;
    if (!canUseView("tablero")) { host.replaceChildren(); return; }
    const stages = window.JBIKER_ORDER_STATES;
    host.innerHTML = stages.map((state) => {
      const orders = (data.ordenes || []).filter((order) => order.estado === state);
      return `<button class="card board-stage" data-board-stage="${esc(state)}"><span>${esc(state)}</span><b>${orders.length}</b><small>${orders.slice(0, 2).map((order) => esc(`${order.num} · ${getMoto(order.motoId)?.placa || "Moto"}`)).join("<br>") || "Sin órdenes"}</small></button>`;
    }).join("");
  }

  /** Adds the WhatsApp approval-request action to each expanded quote card. */
  function decorateQuoteActions() {
    for (const quote of data.cotizaciones) {
      const card = $$(".quote-fold").find((item) => item.dataset.quoteId === quote.id);
      const actions = card?.querySelector(".quote-actions");
      if (!actions || actions.querySelector("[data-request-approval]")) continue;
      const button = document.createElement("button");
      button.className = "text-button";
      button.dataset.requestApproval = quote.id;
      button.textContent = "Solicitar aprobación";
      actions.append(button);
    }
  }

  /** Renders agenda, maintenance history, cash movement and the workboard. */
  function renderOperations() {
    renderAgenda();
    renderHistory();
    if (historyDialog.open) renderBikeHistory();
    renderFinance();
    renderBoard();
    decorateQuoteActions();
  }

  /** Opens WhatsApp with a clear approval/rejection reply request for a quote. */
  function requestQuoteApproval(quoteId) {
    const quote = data.cotizaciones.find((item) => item.id === quoteId);
    if (!quote) return;
    const bike = getMoto(quote.moto);
    const message = `Hola ${quote.cliente}, te enviamos la cotización ${quote.num} de JBiker por ${cash(quoteTotal(quote))}. Para responder, escribe APROBADO o RECHAZADO e indica si tienes observaciones.`;
    if(openWhatsApp(quote.telefono||bike?.telefono,message))notify("Revisa y confirma el envío en WhatsApp.");
  }

  /** Opens a prefilled appointment reminder; the administrator still reviews and sends it. */
  function remindAppointment(appointmentId) {
    const appointment = data.citas.find((item) => item.id === appointmentId);
    if (!appointment) return;
    const bike = getMoto(appointment.motoId);
    const message = `Hola ${appointment.cliente}, te recordamos tu cita en JBiker el ${appointment.fecha} a las ${appointment.hora}${bike ? ` para tu moto ${bike.placa}` : ""}. Motivo: ${appointment.motivo}. Responde a este mensaje si necesitas cambiarla.`;
    openWhatsApp(appointment.telefono || bike?.telefono, message);
  }

  /** Opens a maintenance reminder for a motorcycle already marked as due or near due. */
  function remindMaintenance(bikeId) {
    const bike = getMoto(bikeId);
    if (!bike) return;
    const dueKm = Number(bike.proximoMantenimientoKm) || 0;
    const dueDate = bike.proximoMantenimientoFecha || "";
    const reminder = [dueKm ? `alrededor de ${dueKm.toLocaleString("es-CO")} km` : "", dueDate ? `antes del ${dueDate}` : ""].filter(Boolean).join(" o ");
    const message = `Hola ${bike.cliente}, en JBiker tenemos anotado que a tu moto ${bike.placa} le corresponde mantenimiento ${reminder}. ¿Quieres que agendemos una revisión?`;
    openWhatsApp(bike.telefono, message);
  }

  /** Exports inventory and finance lists to CSV for spreadsheet review. */
  function exportCsv() {
    const rows = [["Fecha", "Tipo", "Detalle", "Valor"]];
    for (const row of financeMovements()) rows.push([row.fecha, row.tipo, row.detalle, row.valor]);
    const csvValue = value => {
      if (typeof value === "number") return String(value);
      const text = String(value ?? "");
      const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"', '""') + '"';
    };
    const csv = rows.map(row => row.map(csvValue).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `jbiker-movimientos-${today()}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  $("#finance-content").addEventListener("change", (event) => {
    const key = event.target.dataset.financeFilter;
    if (!Object.hasOwn(financeFilter, key)) return;
    financeFilter[key] = event.target.value;
    renderFinance();
    $(`[data-finance-filter="${key}"]`)?.focus();
  });
  window.renderOperations = renderOperations;
  const baseRender = window.render;
  window.render = function () {
    baseRender();
    renderOperations();
  };
  const baseGo = window.go;
  window.go = function (view) {
    baseGo(view);
    if (historyDialog.open && !$("#v-motos").classList.contains("active")) historyDialog.close();
    if (["agenda", "historial", "finanzas", "tablero"].includes(view)) renderOperations();
  };
  const baseRenderTables = window.renderTables;
  window.renderTables = function () {
    baseRenderTables();
    decorateQuoteActions();
  };

  document.addEventListener("click", (event) => {
    const target = event.target;
    const history = target.closest("[data-bike-history]");
    if (history) return openBikeHistory(history.dataset.bikeHistory, history);
    const appointmentReminder = target.closest("[data-remind-appointment]");
    if (appointmentReminder) return remindAppointment(appointmentReminder.dataset.remindAppointment);
    const maintenanceReminder = target.closest("[data-maintenance-whatsapp]");
    if (maintenanceReminder) return remindMaintenance(maintenanceReminder.dataset.maintenanceWhatsapp);
    if (target.closest("[data-new-appointment]")) return appointmentForm();
    if (target.closest("[data-expense]")) return expenseForm();
    if (target.closest("[data-purchase]")) return purchaseForm();
    if (target.closest("[data-backup]")) return backupForm();
    if (target.closest("[data-export-csv]")) return exportCsv();
    const receivedPurchase = target.closest("[data-receive-purchase]");
    if (receivedPurchase) {
      const purchase = data.compras.find((item) => item.id === receivedPurchase.dataset.receivePurchase);
      const part = data.partes.find((item) => item.id === purchase?.parteId);
      if (purchase && part) { receivePurchase(purchase, part); save(); render(); renderOperations(); notify("Compra recibida y existencias actualizadas."); }
      return;
    }
    const approval = target.closest("[data-request-approval]");
    if (approval) return requestQuoteApproval(approval.dataset.requestApproval);
    const reschedule = target.closest("[data-reschedule]");
    if (reschedule) return appointmentForm(reschedule.dataset.reschedule);
    const receiveAppointment = target.closest("[data-receive-appointment]");
    if (receiveAppointment) {
      const appointment = data.citas.find((item) => item.id === receiveAppointment.dataset.receiveAppointment);
      if(!appointment||!isPendingAppointment(appointment.estado)||appointmentHasOrder(appointment.id))return;
      return window.JBIKER_RECEIVE_APPOINTMENT?.(appointment);
    }
    const reminder = target.closest("[data-history-reminder]");
    if (reminder) return maintenanceForm(reminder.dataset.historyReminder);
    const board = target.closest("[data-board-stage]");
    if (board) {
      go("ordenes");
      const filter = $("#order-status-filter");
      if (filter) {
        filter.value = board.dataset.boardStage;
        filter.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return;
    }
    const removeAppointment = target.closest("[data-delete-appointment]");
    if(removeAppointment){
      const id=removeAppointment.dataset.deleteAppointment;
      if(appointmentHasOrder(id))return notify("No puedes eliminar una cita vinculada a una orden.");
      if(!data.citas.some(item=>item.id===id)||!confirm("¿Eliminar esta cita?"))return;
      const before=data.citas;data.citas=before.filter(item=>item.id!==id);
      try{save();}catch{data.citas=before;notify("No se pudo eliminar la cita.");return;}
      render();
    }
  });

  document.addEventListener("change", (event) => {
    const status = event.target.closest("[data-appointment-state]");
    if (status) {
      const appointment = data.citas.find((item) => item.id === status.dataset.appointmentState);
      if(!appointment||appointment.estado===status.value)return;
      const previous=appointment.estado;
      if(appointmentHasOrder(appointment.id)){status.value=previous;notify("No puedes cambiar el estado de una cita vinculada a una orden.");return;}
      if(!["Programada","Confirmada","Atendida","Cancelada"].includes(status.value)){status.value=previous;return;}
      if(isPendingAppointment(status.value)&&appointmentConflicts(appointment,appointment.id)){
        status.value=previous;notify("Ya hay una cita a esa hora para esa moto o mecánico.");return;
      }
      appointment.estado=status.value;
      try{save();}catch{appointment.estado=status.value=previous;notify("No se pudo actualizar la cita.");return;}
      render();
    }
    if (event.target.id === "history-search") renderHistory();
    if (event.target.id === "order-status-filter") window.renderOrders?.();
  });

  renderOperations();
})();
