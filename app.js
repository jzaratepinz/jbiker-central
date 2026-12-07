/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * app.js — shared data, navigation, summaries, filters, and motorcycle/part forms.
 */

/** Demo records shown only when local storage has no snapshot. Neon replaces them after sign-in. */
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
    { id: "q1", num: "JB-001", cliente: "Andrés Rojas", moto: "m1", fecha: new Date().toISOString().slice(0, 10), detalle: "Cambio de aceite y revisión general", total: 125000, estado: "Pendiente" },
    { id: "q2", num: "JB-002", cliente: "Laura Méndez", moto: "m2", fecha: new Date(Date.now() - 172800000).toISOString().slice(0, 10), detalle: "Kit de arrastre y mano de obra", total: 240000, estado: "Aprobada" },
    { id: "q3", num: "JB-003", cliente: "Carlos Vega", moto: "m3", fecha: new Date(Date.now() - 345600000).toISOString().slice(0, 10), detalle: "Diagnóstico eléctrico", total: 40000, estado: "Pendiente" },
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
const date = (value) => new Date(`${value}T12:00:00`).toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
/** Calculates a quote total including approved additional work. */
const quoteTotal = (quote) => (Array.isArray(quote.lineas) ? quote.lineas.reduce((sum, line) => sum + Number(line.cantidad || 1) * Number(line.valor || 0), 0) : Number(quote.total) || 0) + (Array.isArray(quote.adicionales) ? quote.adicionales.reduce((sum, line) => sum + Number(line.cantidad || 1) * Number(line.valor || 0), 0) : 0);

/** Closes the shared dialog used by every feature form. */
function closeModal() {
  document.getElementById("bg").classList.remove("open");
}

/** Rebuilds the dashboard cards and recent-record tables. */
function render() {
  document.getElementById("n-motos").textContent = data.motos.length;
  document.getElementById("n-pend").textContent = data.cotizaciones.filter((quote) => quote.estado === "Pendiente").length;
  document.getElementById("n-parts").textContent = data.partes.length;
  const month = new Date().toISOString().slice(0, 7);
  document.getElementById("n-total").textContent = cash(data.cotizaciones.filter((quote) => quote.fecha?.startsWith(month)).reduce((sum, quote) => sum + quoteTotal(quote), 0));
  const localNow = new Date();
  const localToday = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, "0")}-${String(localNow.getDate()).padStart(2, "0")}`;
  document.getElementById("n-orders-open").textContent = (data.ordenes || []).filter((order) => order.estado !== "Entregada").length;
  document.getElementById("n-appointments-today").textContent = (data.citas || []).filter((appointment) => appointment.fecha === localToday && !["Atendida", "Cancelada"].includes(appointment.estado)).length;
  document.getElementById("recent-bikes").innerHTML = data.motos.slice(-4).reverse().map((moto) => `<tr><td><b>${escapeHtml(moto.marca)} ${escapeHtml(moto.modelo)}</b></td><td>${escapeHtml(moto.placa)}</td><td>${escapeHtml(moto.cliente)}</td><td><span class="badge ${moto.estado === "En taller" ? "pending" : ""}">${escapeHtml(moto.estado)}</span></td></tr>`).join("") || '<tr><td colspan="4">Sin motos registradas.</td></tr>';
  document.getElementById("recent-quotes").innerHTML = data.cotizaciones.slice(-4).reverse().map((quote) => `<tr><td>${escapeHtml(quote.num)}</td><td>${escapeHtml(quote.cliente)}</td><td>${escapeHtml(getMoto(quote.moto)?.modelo || "—")}</td><td>${date(quote.fecha)}</td><td><b>${cash(quoteTotal(quote))}</b></td><td>${escapeHtml(quote.estado)}</td></tr>`).join("") || '<tr><td colspan="6">Sin cotizaciones.</td></tr>';
  const lowStock = data.partes.filter((part) => Number(part.stock) <= LOW_STOCK_THRESHOLD);
  document.getElementById("low-stock").innerHTML = lowStock.map((part) => `<div class="list-item"><span>${escapeHtml(part.nombre)}<small class="part-reference">${escapeHtml(part.ref)}</small></span><span class="badge ${part.stock <= 2 ? "low" : "pending"}">${part.stock} un.</span></div>`).join("") || '<div class="list-item">Inventario al día.</div>';
  renderTables();
}

/** Renders motorcycles, parts, and quote cards using the current search and filter values. */
function renderTables() {
  const bikeSearch = (document.getElementById("find-bike")?.value || "").toLowerCase();
  document.getElementById("bikes").innerHTML = data.motos.filter((moto) => [moto.marca, moto.modelo, moto.placa, moto.cliente].join(" ").toLowerCase().includes(bikeSearch)).map((moto) => `<tr><td><b>${escapeHtml(moto.marca)} ${escapeHtml(moto.modelo)}</b><div><button class="text-button" data-edit-moto="${escapeHtml(moto.id)}">Editar</button></div></td><td><b>${escapeHtml(moto.placa)}</b></td><td>${escapeHtml(moto.cliente)}</td><td>${escapeHtml(moto.telefono)}</td><td>${escapeHtml(moto.anio)}</td><td>${escapeHtml(moto.estado)}</td><td><button class="text-button" data-del="motos" data-id="${escapeHtml(moto.id)}">Eliminar</button></td></tr>`).join("") || '<tr><td colspan="7">No hay coincidencias.</td></tr>';

  const partSearch = (document.getElementById("find-part")?.value || "").toLowerCase();
  const partFilter = document.getElementById("filter-stock")?.value || "all";
  document.getElementById("parts").innerHTML = data.partes.filter((part) => [part.nombre, part.ref, part.aplica].join(" ").toLowerCase().includes(partSearch) && (partFilter === "all" || Number(part.stock) <= LOW_STOCK_THRESHOLD)).map((part) => `<tr><td>${escapeHtml(part.nombre)}<div><button class="text-button" data-edit-part="${escapeHtml(part.id)}">Editar</button></div></td><td>${escapeHtml(part.ref)}</td><td>${escapeHtml(part.aplica)}</td><td><span class="badge ${part.stock <= 2 ? "low" : part.stock <= LOW_STOCK_THRESHOLD ? "pending" : ""}">${part.stock} un.</span></td><td>${cash(part.precio)}</td><td><button class="text-button" data-addstock="${escapeHtml(part.id)}">＋ Stock</button> <button class="text-button" data-del="partes" data-id="${escapeHtml(part.id)}">Eliminar</button></td></tr>`).join("") || '<tr><td colspan="6">No hay coincidencias.</td></tr>';

  const quoteSearch = (document.getElementById("find-quote")?.value || "").toLowerCase();
  const quoteFilter = document.getElementById("filter-quote")?.value || "all";
  document.getElementById("quotes").innerHTML = data.cotizaciones.filter((quote) => (`${quote.cliente} ${quote.num}`).toLowerCase().includes(quoteSearch) && (quoteFilter === "all" || quote.estado === quoteFilter)).slice().reverse().map((quote) => {
    const delivered = quote.estado === "Entregada";
    const statusControl = delivered
      ? '<span class="badge">Entregada desde la orden de trabajo</span>'
      : `<select aria-label="Estado ${escapeHtml(quote.num)}" data-status="${escapeHtml(quote.id)}"><option ${quote.estado === "Pendiente" ? "selected" : ""}>Pendiente</option><option ${quote.estado === "Aprobada" ? "selected" : ""}>Aprobada</option><option ${quote.estado === "Rechazada" ? "selected" : ""}>Rechazada</option></select>`;
    const additional = delivered ? "" : `<button class="text-button" data-extra="${escapeHtml(quote.id)}">＋ Agregar adicional</button>`;
    return `<article class="card quote"><details class="quote-fold"><summary><div class="quote-summary-heading"><h3>${escapeHtml(quote.num)} · ${escapeHtml(quote.cliente)}</h3><span class="badge ${quote.estado === "Pendiente" ? "pending" : ""}">${escapeHtml(quote.estado)}</span></div><div class="quote-summary-meta"><small>${escapeHtml(getMoto(quote.moto)?.marca || "Moto")} ${escapeHtml(getMoto(quote.moto)?.modelo || "")} · ${date(quote.fecha)}</small><strong>${cash(quoteTotal(quote))}</strong></div><span class="quote-chevron" aria-hidden="true">⌄</span></summary><div class="quote-content"><p>${escapeHtml(quote.detalle || "Sin detalle registrado")}</p>${statusControl}<div class="quote-actions">${additional}<button class="text-button" data-print="${escapeHtml(quote.id)}">Ver cotización</button><button class="text-button" data-whatsapp="${escapeHtml(quote.id)}">Enviar PDF</button><button class="text-button" data-del="cotizaciones" data-id="${escapeHtml(quote.id)}">Eliminar</button></div></div></details></article>`;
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
  title.textContent = config.title;
  form.className = "form";
  form.innerHTML = config.fields.map(([name, label, typeName, placeholder]) => {
    const value = existing?.[name] ?? "";
    const control = typeName === "select"
      ? `<select id="field-${name}" name="${name}" required><option value="">Selecciona</option>${placeholder.map((option) => `<option ${option === value ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>`
      : `<input id="field-${name}" name="${name}" type="${typeName}" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" ${typeName === "number" ? "min=\"0\" step=\"1\"" : ""} required>`;
    return `<div class="field wide"><label for="field-${name}">${label} *</label>${control}</div>`;
  }).join("") + `<div class="form-help wide">${existing ? "Las existencias se ajustan con el botón ＋ Stock para mantener el historial." : "Los campos con * son obligatorios."}</div><div class="actions"><button type="button" class="btn light" id="cancel">Cancelar</button><button class="btn">${existing ? "Guardar cambios" : "Guardar"}</button></div>`;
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
  if (navigate) go(navigate.dataset.goto);
  const create = target.closest("[data-new]");
  if (create) openForm(create.dataset.new);
  const editBike = target.closest("[data-edit-moto]");
  if (editBike) openForm("moto", editBike.dataset.editMoto);
  const editPart = target.closest("[data-edit-part]");
  if (editPart) openForm("repuesto", editPart.dataset.editPart);
  const remove = target.closest("[data-del]");
  if (remove && confirm("¿Eliminar este registro?")) {
    data[remove.dataset.del] = data[remove.dataset.del].filter((item) => item.id !== remove.dataset.id);
    save(); render();
  }
  const addStock = target.closest("[data-addstock]");
  if (addStock) {
    const part = data.partes.find((item) => item.id === addStock.dataset.addstock);
    if (!part) return;
    const enteredQuantity = prompt(`Unidades para agregar a ${part.nombre}`, "1");
    if (enteredQuantity === null) return;
    const quantity = Number(enteredQuantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      notify("Ingresa una cantidad entera mayor que cero.");
      return;
    }
    part.stock = Number(part.stock) + quantity;
    data.movimientosInventario.push({ id: crypto.randomUUID(), parteId: part.id, nombre: part.nombre, tipo: "Ajuste de stock", cantidad: quantity, fecha: new Date().toISOString(), detalle: "Ajuste manual de inventario" });
    save(); render(); notify(`${quantity} unidades agregadas a ${part.nombre}.`);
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
  quote.estado = select.value; save(); render();
});

/** Replaces local data only after the authenticated cloud adapter dispatches its snapshot. */
window.addEventListener("jbiker:cloud-loaded", (event) => {
  data = event.detail;
  localStorage.setItem("jbiker-central", JSON.stringify(data));
  render(); go("inicio");
});

/** Displays the current local date in the application header. */
document.getElementById("date").textContent = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
render();
