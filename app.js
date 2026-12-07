/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * app.js — shared data, navigation, summaries, filters, and motorcycle/part forms.
 */

/** Demo records shown only when local storage has no snapshot. Neon replaces them after sign-in. */
/** Colombian workshop calendar date; UTC remains the format for event timestamps. */
const workshopCalendar = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" });
function businessDate(now = new Date(), days = 0) {
  if (!Number.isFinite(now.getTime())) return "";
  const parts = Object.fromEntries(workshopCalendar.formatToParts(now).map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day + days)).toISOString().slice(0, 10);
}
const canUseView = (view) => !window.JBIKER_PERMISSIONS || window.JBIKER_PERMISSIONS[view] === true;
window.canUseView = canUseView;

const initial = {
  motos: [
    { id: "m1", marca: "Yamaha", modelo: "FZ 2.0", placa: "KTM-42F", cliente: "Andrés Rojas", telefono: "300 555 0198", anio: 2022, estado: "En taller" },
    { id: "m2", marca: "Bajaj", modelo: "Pulsar NS 200", placa: "LQZ-81D", cliente: "Laura Méndez", telefono: "311 208 4450", anio: 2021, estado: "Registrada" },
    { id: "m3", marca: "Honda", modelo: "CB 190R", placa: "MNP-37A", cliente: "Carlos Vega", telefono: "315 442 9031", anio: 2023, estado: "Registrada" },
  ],
  partes: [
    { id: "p1", nombre: "Pastillas de freno delanteras", ref: "YAM-FZ-014", aplica: "Yamaha FZ", stock: 4, precio: 48000 },
    { id: "p2", nombre: "Filtro de aceite", ref: "UNI-OF-202", aplica: "Multimarca", stock: 12, precio: 22000 },
    { id: "p3", nombre: "Kit de arrastre reforzado", ref: "BAJ-KA-098", aplica: "Pulsar NS 200", stock: 2, precio: 185000 },
    { id: "p4", nombre: "Aceite 10W-40 1L", ref: "MOT-1040-1", aplica: "Multimarca", stock: 3, precio: 42000 },
  ],
  cotizaciones: [
    { id: "q1", num: "JB-001", cliente: "Andrés Rojas", moto: "m1", fecha: businessDate(), detalle: "Cambio de aceite y revisión general", total: 125000, estado: "Pendiente" },
    { id: "q2", num: "JB-002", cliente: "Laura Méndez", moto: "m2", fecha: businessDate(new Date(), -2), detalle: "Kit de arrastre y mano de obra", total: 240000, estado: "Aprobada" },
    { id: "q3", num: "JB-003", cliente: "Carlos Vega", moto: "m3", fecha: businessDate(new Date(), -4), detalle: "Diagnóstico eléctrico", total: 40000, estado: "Pendiente" },
  ],
};

/** One threshold powers the dashboard badge and inventory filter. */
const LOW_STOCK_THRESHOLD = 4;
window.JBIKER_LOW_STOCK_THRESHOLD = LOW_STOCK_THRESHOLD;

/** Loads the browser cache; an authenticated Neon snapshot replaces it after sign-in. */
let data;
try {
  data = JSON.parse(localStorage.getItem("jbiker-central")) || initial;
} catch {
  data = initial;
}
for (const key of ["motos", "partes", "cotizaciones", "ordenes", "citas", "gastos", "compras", "movimientosInventario", "serviciosFrecuentes"]) {
  if (!Array.isArray(data[key])) data[key] = [];
}

/** Persists the local cache and notifies Neon sync when an administrator is signed in. */
const save = () => {
  localStorage.setItem("jbiker-central", JSON.stringify(data));
  window.dispatchEvent(new CustomEvent("jbiker:data-changed", { detail: data }));
};
/** Formats a number as Colombian pesos. */
const cash = (value) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(+value || 0);
/** Escapes untrusted text before inserting it into HTML. */
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
/** Finds a motorcycle by its stable record ID. */
const getMoto = (id) => data.motos.find((moto) => moto.id === id);
/** Formats an ISO date for display without a timezone day shift. */
const date = (value) => value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-CO", { day: "2-digit", month: "short" }) : "—";
/** Format WhatsApp recipients without changing an explicit country code. */
function whatsappRecipient(value){
  const raw=String(value||"").trim();
  if(!/^\+?[\d ().-]+$/.test(raw))return "";
  let digits=raw.replace(/\D/g,"");
  const explicit=raw.startsWith("+")||digits.startsWith("00");
  if(digits.startsWith("00"))digits=digits.slice(2);
  if(!explicit&&digits.length===10)digits="57"+digits;
  return /^[1-9]\d{6,14}$/.test(digits)?digits:"";
}
/** Calculates a quote total including approved additional work. */
const quoteTotal = (quote) => (Array.isArray(quote.lineas) ? quote.lineas.reduce((sum, line) => sum + Number(line.cantidad || 1) * Number(line.valor || 0), 0) : Number(quote.total) || 0) + (Array.isArray(quote.adicionales) ? quote.adicionales.reduce((sum, line) => sum + Number(line.cantidad || 1) * Number(line.valor || 0), 0) : 0);

/** Only approved amounts belong in receivables and delivery. */
window.JBIKER_CHARGE_TOTAL=order=>{
  if(order.estado==="Devuelta sin reparación")return 0;
  if(order.estado==="Entregada"&&order.totalCerrado!=null)return Number(order.totalCerrado)||0;
  const quote=data.cotizaciones.find(q=>q.id===order.cotizacionId||q.ordenId===order.id);
  if(quote?.revisionAdicional)return Number(quote.revisionAdicional.totalAnterior)||0;
  return quote?["Aprobada","Entregada"].includes(quote.estado)?quoteTotal(quote):0:order.estado==="Entregada"?Number(order.total)||0:0;
};

/** Closes the shared dialog used by every feature form. */
function closeModal() {
  document.getElementById("bg").classList.remove("open");
}

/** Rebuilds the dashboard cards and recent-record tables. */
function render() {
  document.getElementById("n-motos").textContent = data.motos.length;
  document.getElementById("n-pend").textContent = data.cotizaciones.filter((quote) => quote.estado === "Pendiente").length;
  document.getElementById("n-parts").textContent = data.partes.length;
  const month = businessDate().slice(0, 7);
  document.getElementById("n-total").textContent = cash(data.cotizaciones.filter((quote) => quote.fecha?.startsWith(month)).reduce((sum, quote) => sum + quoteTotal(quote), 0));
  const localToday = businessDate();
  document.getElementById("n-orders-open").textContent = (data.ordenes || []).filter(order=>!["Entregada","Devuelta sin reparación"].includes(order.estado)).length;
  document.getElementById("n-appointments-today").textContent = (data.citas || []).filter((appointment) => appointment.fecha === localToday && !["Atendida", "Cancelada"].includes(appointment.estado)).length;
  renderWorkshopToday(localToday);
  document.getElementById("recent-bikes").innerHTML = data.motos.slice(-4).reverse().map((moto) => `<tr><td><b>${escapeHtml(moto.marca)} ${escapeHtml(moto.modelo)}</b></td><td>${escapeHtml(moto.placa)}</td><td>${escapeHtml(moto.cliente)}</td><td><span class="badge ${moto.estado === "En taller" ? "pending" : ""}">${escapeHtml(moto.estado)}</span></td></tr>`).join("") || '<tr><td colspan="4">Sin motos registradas.</td></tr>';
  document.getElementById("recent-quotes").innerHTML = data.cotizaciones.slice(-4).reverse().map((quote) => `<tr><td>${escapeHtml(quote.num)}</td><td>${escapeHtml(quote.cliente)}</td><td>${escapeHtml(getMoto(quote.moto)?.modelo || "—")}</td><td>${date(quote.fecha)}</td><td><b>${cash(quoteTotal(quote))}</b></td><td>${escapeHtml(quote.estado)}</td></tr>`).join("") || '<tr><td colspan="6">Sin cotizaciones.</td></tr>';
  const lowStock = data.partes.filter((part) => Number(part.stock) <= LOW_STOCK_THRESHOLD);
  document.getElementById("low-stock").innerHTML = lowStock.map((part) => `<div class="list-item"><span>${escapeHtml(part.nombre)}<small class="part-reference">${escapeHtml(part.ref)}</small></span><span class="badge ${part.stock <= 2 ? "low" : "pending"}">${part.stock} un.</span></div>`).join("") || '<div class="list-item">Inventario al día.</div>';
  renderTables();
}

/** Derives action-oriented workshop metrics from open orders and actual payment records. */
function renderWorkshopToday(today) {
  document.querySelectorAll("[data-requires-view]").forEach((item) => { item.hidden = !canUseView(item.dataset.requiresView); });
  const orders = data.ordenes || [];
  const ready=orders.filter(order=>order.estado==="Lista para entregar"&&!window.JBIKER_EXTRA_PENDING?.(order)&&data.cotizaciones.some(q=>(q.id===order.cotizacionId||q.ordenId===order.id)&&q.estado==="Aprobada"&&!q.revisionAdicional));
  const getBalance = (order) => {
    const charged=window.JBIKER_CHARGE_TOTAL(order);
    const paid = (order.pagos || []).reduce((sum, p) => sum + (Number(p.valor) || 0), 0);
    return Math.max(0, charged - paid);
  };
  const appointments = (data.citas || []).filter((item) => item.fecha === today && !["Atendida", "Cancelada"].includes(item.estado)).sort((a, b) => String(a.hora || "").localeCompare(b.hora || ""));
  document.getElementById("n-ready").textContent = ready.length;
  document.getElementById("n-receivable").textContent = cash(orders.reduce((total, order) => total + getBalance(order), 0));
  const rows = [
    ...(canUseView("agenda") ? appointments.map((a) => ({ title: a.motivo || "Cita de taller", detail: a.cliente, badge: a.hora || "Hoy" })) : []),
    ...(canUseView("ordenes") ? ready.map((o) => ({ title: `${o.num || "Orden"} · Lista para entrega`, detail: getMoto(o.motoId)?.placa || o.cliente, badge: getBalance(o) > 0 ? "Saldo pendiente" : "Lista" })) : []),
  ].slice(0, 5);
  document.getElementById("today-priorities").innerHTML = rows.map((r) => `<div class="list-item"><span><b>${escapeHtml(r.title)}</b><small class="part-reference">${escapeHtml(r.detail)}</small></span><span class="badge pending">${escapeHtml(r.badge)}</span></div>`).join("") || '<div class="list-item">No hay citas ni motos listas en tus secciones.</div>';
}

/** Renders motorcycles, parts, and quote cards using the current search and filter values. */
function renderTables() {
  const bikeSearch = (document.getElementById("find-bike")?.value || "").toLowerCase();
  const showBikeHistory = canUseView("motos") && canUseView("historial");
  document.getElementById("bikes").innerHTML = data.motos.filter((moto) => [moto.marca, moto.modelo, moto.placa, moto.cliente].join(" ").toLowerCase().includes(bikeSearch)).map((moto) => {
    const id = escapeHtml(moto.id), plate = escapeHtml(moto.placa);
    return `<tr class="bike-row" role="row">
      <td class="bike-name" role="cell"><b>${escapeHtml(moto.marca)} ${escapeHtml(moto.linea || moto.modelo)}</b></td>
      <td class="bike-plate" role="cell"><b>${plate}</b></td>
      <td class="bike-owner" role="cell">${escapeHtml(moto.cliente)}</td>
      <td class="bike-phone" role="cell" data-label="Tel.:">${escapeHtml(moto.telefono)}</td>
      <td class="bike-year" role="cell" data-label="Año:">${escapeHtml(moto.anio)}</td>
      <td class="bike-status" role="cell">${escapeHtml(moto.estado)}</td>
      <td class="bike-controls" role="cell"><div class="bike-row-actions">
        <button class="text-button" type="button" data-edit-moto="${id}">Editar</button>
        ${showBikeHistory ? `<button class="text-button bike-history-trigger" type="button" data-bike-history="${id}" aria-haspopup="dialog" aria-label="Ver historial de ${plate}">Ver historial</button>` : ""}
        <button class="text-button" type="button" data-del="motos" data-id="${id}">Eliminar</button>
      </div></td>
    </tr>`;
  }).join("") || '<tr class="bike-empty"><td colspan="7">No hay coincidencias.</td></tr>';

  const partSearch = (document.getElementById("find-part")?.value || "").toLowerCase();
  const partFilter = document.getElementById("filter-stock")?.value || "all";
  document.getElementById("parts").innerHTML = data.partes.filter((part) => [part.nombre, part.ref, part.aplica].join(" ").toLowerCase().includes(partSearch) && (partFilter === "all" || Number(part.stock) <= LOW_STOCK_THRESHOLD)).map((part) => `<tr><td>${escapeHtml(part.nombre)}<div><button class="text-button" data-edit-part="${escapeHtml(part.id)}">Editar</button></div></td><td>${escapeHtml(part.ref)}</td><td>${escapeHtml(part.aplica)}</td><td><span class="badge ${part.stock <= 2 ? "low" : part.stock <= LOW_STOCK_THRESHOLD ? "pending" : ""}">${part.stock} un.</span></td><td>${cash(part.precio)}</td><td><button class="text-button" data-addstock="${escapeHtml(part.id)}">Ajustar stock</button> <button class="text-button" data-del="partes" data-id="${escapeHtml(part.id)}">Eliminar</button></td></tr>`).join("") || '<tr><td colspan="6">No hay coincidencias.</td></tr>';

  const quoteSearch = (document.getElementById("find-quote")?.value || "").toLowerCase();
  const quoteFilter = document.getElementById("filter-quote")?.value || "all";
  document.getElementById("quotes").innerHTML = data.cotizaciones.filter((quote) => (`${quote.cliente} ${quote.num}`).toLowerCase().includes(quoteSearch) && (quoteFilter === "all" || quote.estado === quoteFilter)).slice().reverse().map((quote) => {
    const delivered=quote.estado==="Entregada"||data.ordenes.some(o=>(o.id===quote.ordenId||o.cotizacionId===quote.id)&&["Entregada","Devuelta sin reparación"].includes(o.estado));
    const statusControl = delivered
      ? '<span class="badge">Cerrada desde la orden de trabajo</span>'
      : `<select aria-label="Estado ${escapeHtml(quote.num)}" data-status="${escapeHtml(quote.id)}"><option ${quote.estado === "Pendiente" ? "selected" : ""}>Pendiente</option><option ${quote.estado === "Aprobada" ? "selected" : ""}>Aprobada</option><option ${quote.estado === "Rechazada" ? "selected" : ""}>Rechazada</option></select>`;
    const additional = delivered ? "" : `<button class="text-button" data-extra="${escapeHtml(quote.id)}">＋ Agregar adicional</button>`;
    return `<article class="card quote"><details class="quote-fold" data-quote-id="${escapeHtml(quote.id)}"><summary><div class="quote-summary-heading"><h3>${escapeHtml(quote.num)} · ${escapeHtml(quote.cliente)}</h3><span class="badge ${quote.estado === "Pendiente" ? "pending" : ""}">${escapeHtml(quote.estado)}</span></div><div class="quote-summary-meta"><small>${escapeHtml(getMoto(quote.moto)?.marca || "Moto")} ${escapeHtml(getMoto(quote.moto)?.modelo || "")} · ${date(quote.fecha)}</small><strong>${cash(quoteTotal(quote))}</strong></div><span class="quote-chevron" aria-hidden="true">⌄</span></summary><div class="quote-content"><p>${escapeHtml(quote.detalle || "Sin detalle registrado")}</p>${statusControl}${quote.aprobacion?`<small>Aprobación v${escapeHtml(quote.aprobacion.version)} · ${escapeHtml(quote.aprobacion.medio||"")} · ${cash(quote.aprobacion.total)} · ${date(businessDate(new Date(quote.aprobacion.fecha)))}</small>`:""}<div class="quote-actions">${additional}<button class="text-button" data-print="${escapeHtml(quote.id)}">Ver cotización</button><button class="text-button" data-whatsapp="${escapeHtml(quote.id)}">Enviar PDF</button><button class="text-button" data-del="cotizaciones" data-id="${escapeHtml(quote.id)}">Eliminar</button></div></div></details></article>`;
  }).join("") || '<div class="card quote">No hay cotizaciones que coincidan.</div>';
}

/** Selects a view, updates the active menu item, and refreshes its breadcrumb. */
function go(view) {
  const labels = { inicio: "Resumen", motos: "Motos", ordenes: "Órdenes", tablero: "Tablero", repuestos: "Repuestos", cotizaciones: "Cotizaciones", agenda: "Agenda", historial: "Historial", finanzas: "Finanzas" };
  if (!labels[view]) return;
  const permissions = window.JBIKER_PERMISSIONS;
  if (permissions && permissions[view] !== true) {
    window.notify?.("Tu perfil no tiene permiso para abrir esta sección.");
    return;
  }
  document.querySelectorAll(".view").forEach((section) => section.classList.toggle("active", section.id === `v-${view}`));
  document.querySelectorAll(".nav button").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  document.querySelectorAll(".mobile-quick [data-goto]").forEach((button) => {
    if (button.dataset.goto === view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  document.getElementById("crumb").textContent = labels[view];
}
window.go = go;
window.render = render;
window.renderTables = renderTables;

/** Opens a new motorcycle or part form, or preloads a part for editing. */
function openForm(type, recordId = "") {
  if (type !== "moto" && type !== "repuesto") return;
  const existing = type === "repuesto" ? data.partes.find((part) => part.id === recordId) : null;
  const title = document.getElementById("modal-title");
  const form = document.getElementById("form");
  const config = type === "repuesto"
    ? { title: existing ? "Editar repuesto" : "Agregar repuesto", fields: [["nombre", "Nombre del repuesto", "text", "Filtro de aire"], ["ref", "Referencia", "text", "REF-001"], ["aplica", "Aplicación / modelo", "text", "Multimarca"], ...(existing ? [] : [["stock", "Unidades disponibles", "number", "0"]]), ["precio", "Precio de venta (COP)", "number", "0"]] }
    : { title: "Registrar moto", fields: [["cliente", "Propietario", "text", "Ej. Camila Pérez"], ["telefono", "Teléfono", "tel", "300 000 0000"], ["marca", "Marca", "text", "Yamaha"], ["modelo", "Modelo", "text", "FZ 2.0"], ["placa", "Placa", "text", "ABC-123"], ["anio", "Año", "number", "2024"], ["estado", "Estado", "select", ["Registrada", "En taller"]]] };
  if (recordId && type === "repuesto" && !existing) { notify("El repuesto ya no está disponible."); return; }
  title.textContent = config.title;
  form.className = "form";
  form.innerHTML = config.fields.map(([name, label, typeName, placeholder]) => {
    const value = existing?.[name] ?? "";
    const control = typeName === "select"
      ? `<select id="field-${name}" name="${name}" required><option value="">Selecciona</option>${placeholder.map((option) => `<option ${option === value ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>`
      : `<input id="field-${name}" name="${name}" type="${typeName}" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" ${typeName === "number" ? "min=\"0\" step=\"1\"" : ""} required>`;
    return `<div class="field wide"><label for="field-${name}">${label} *</label>${control}</div>`;
  }).join("") + `<div class="form-help wide">${existing ? "Las existencias se ajustan con el botón Ajustar stock para mantener el historial." : "Los campos con * son obligatorios."}</div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">${existing ? "Guardar cambios" : "Guardar"}</button></div>`;
  document.getElementById("bg").classList.add("open");
  document.getElementById("cancel").onclick = closeModal;
  form.onsubmit = (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form).entries());
    const duplicateReference = type === "repuesto" && data.partes.some((part) => part.id !== recordId && String(part.ref || "").trim().toUpperCase() === values.ref.trim().toUpperCase());
    if (duplicateReference) return notify("Ya existe un repuesto con esa referencia.");
    if (type === "repuesto") {
      const part = { ...existing, ...values, stock: existing ? Number(existing.stock) : Number(values.stock), precio: Number(values.precio) };
      if (existing) Object.assign(existing, part);
      else {
        const created = { id: crypto.randomUUID(), ...part };
        data.partes.push(created);
        data.movimientosInventario.push({ id: crypto.randomUUID(), parteId: created.id, nombre: created.nombre, tipo: "Stock inicial", cantidad: created.stock, fecha: new Date().toISOString(), detalle: "Existencias iniciales al crear el repuesto" });
      }
    } else {
      data.motos.push({ id: crypto.randomUUID(), ...values, anio: Number(values.anio) });
    }
    save(); closeModal(); render(); go(type === "moto" ? "motos" : "repuestos"); notify(existing ? "Repuesto actualizado." : "Registro guardado correctamente.");
  };
}
window.openForm = openForm;

/** Confirms record deletion and writes a stock adjustment to the movement ledger. */
document.addEventListener("click", (event) => {
  const target = event.target;
  const view = target.closest("[data-view]");
  if (view && !view.closest(".nav")) go(view.dataset.view);
  const navigate = target.closest("[data-goto]");
  if (navigate) {
    if (navigate.hasAttribute("data-ready-orders") && canUseView("ordenes")) document.getElementById("order-status-filter").value = "Lista para entregar";
    go(navigate.dataset.goto);
  }
  const create = target.closest("[data-new]");
  if (create) {
    const module = { moto: "motos", repuesto: "repuestos", cotizacion: "cotizaciones" }[create.dataset.new];
    if (module && canUseView(module)) openForm(create.dataset.new);
  }
  const editBike = target.closest("[data-edit-moto]");
  if (editBike) openForm("moto", editBike.dataset.editMoto);
  const editPart = target.closest("[data-edit-part]");
  if (editPart) openForm("repuesto", editPart.dataset.editPart);
  const remove = target.closest("[data-del]");
  if (remove) {
    const id = remove.dataset.id;
    const linked = remove.dataset.del === "motos" && (data.ordenes.some((o) => o.motoId === id) || data.cotizaciones.some((q) => q.moto === id) || data.citas.some((c) => c.motoId === id))
      || remove.dataset.del === "partes" && (data.compras.some((p) => p.parteId === id) || data.movimientosInventario.some((m) => m.parteId === id) || data.ordenes.some((o) => o.repuestosUsados?.some((p) => p.parteId === id)))
      || remove.dataset.del === "cotizaciones" && (data.ordenes.some((o) => o.cotizacionId === id) || data.cotizaciones.some((q) => q.id === id && q.ordenId));
    if (linked) { notify("No puedes eliminar un registro vinculado al historial del taller."); return; }
    if (!confirm("¿Eliminar este registro?")) return;
    data[remove.dataset.del] = data[remove.dataset.del].filter((item) => item.id !== remove.dataset.id);
    save(); render();
  }
  const addStock = target.closest("[data-addstock]");
  if (addStock) {
    const part = data.partes.find((item) => item.id === addStock.dataset.addstock);
    if (!part) return;
    const enteredQuantity = prompt(`Ajuste de unidades para ${part.nombre} (ej.: 3 para sumar, -2 para restar)`, "1");
    if (enteredQuantity === null) return;
    const quantity = Number(enteredQuantity);
    if (!Number.isSafeInteger(quantity) || quantity === 0 || !Number.isSafeInteger(Number(part.stock) + quantity) || Number(part.stock) + quantity < 0) {
      notify("Ingresa un ajuste entero que no deje el inventario negativo.");
      return;
    }
    const reason = prompt("Motivo del ajuste", "Recuento físico")?.trim();
    if (!reason) return;
    part.stock = Number(part.stock) + quantity;
    data.movimientosInventario.push({ id: crypto.randomUUID(), parteId: part.id, nombre: part.nombre, tipo: quantity < 0 ? "Ajuste de salida" : "Ajuste de entrada", cantidad: Math.abs(quantity), fecha: new Date().toISOString(), detalle: reason.slice(0, 160) });
    save(); render(); notify(`Existencias actualizadas: ${part.stock} unidades.`);
  }
});

/** Connects search boxes and status selectors to the list renderer. */
["find-bike", "find-part", "find-quote"].forEach((id) => document.getElementById(id).addEventListener("input", renderTables));
["filter-stock", "filter-quote"].forEach((id) => document.getElementById(id).addEventListener("change", renderTables));
document.getElementById("quotes").addEventListener("change", (event) => {
  const select = event.target.closest("[data-status]");
  if (!select) return;
  const quote = data.cotizaciones.find((item) => item.id === select.dataset.status);
  if (!quote) return;
  const next=select.value;select.value=quote.estado;
  if(next==="Aprobada"){window.JBIKER_REQUEST_APPROVAL?.(quote);return;}
  const before=structuredClone(data);
  if(window.JBIKER_QUOTE_STATUS?.(quote,next)!==true){select.value=quote.estado;return;}
  try{save();}catch{data=before;render();notify("No se pudo guardar la decisión.");return;}
  render();
});

/** Replaces local data only after the authenticated cloud adapter dispatches its snapshot. */
window.addEventListener("jbiker:cloud-loaded", (event) => {
  data = event.detail;
  try { localStorage.setItem("jbiker-central", JSON.stringify(data)); }
  catch { window.notify?.("Los datos se cargaron, pero no hay espacio para mantener una copia en el navegador."); }
  render(); go("inicio");
});

/** Displays the current local date in the application header. */
document.getElementById("date").textContent = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", weekday: "long", day: "numeric", month: "long" }).format(new Date());
render();
