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
  const today = () => new Date().toISOString().slice(0, 10);
  /** Normalizes a Colombian mobile number and opens a prefilled WhatsApp message. */
  function openWhatsApp(phone, message) {
    const digits = String(phone || "").replace(/\D/g, "");
    if (digits.length < 10) {
      notify("Agrega un teléfono válido a la ficha del cliente para abrir WhatsApp.");
      return;
    }
    const destination = digits.startsWith("57") ? digits : digits.length === 10 ? `57${digits}` : digits;
    window.open(`https://wa.me/${destination}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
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
  function dateAfter(days) {
    const value = new Date();
    value.setDate(value.getDate() + days);
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  }

  /** Adds an appointment to the workshop calendar. */
  function appointmentForm() {
    const bikes = data.motos
      .map((bike) => `<option value="${esc(bike.id)}">${esc(bike.placa)} · ${esc(bike.marca)} ${esc(bike.modelo)}</option>`)
      .join("");
    showForm(
      "Agendar cita",
      `<div class="field"><label for="appointment-date">Fecha *</label><input id="appointment-date" name="fecha" type="date" value="${today()}" required></div>
       <div class="field"><label for="appointment-time">Hora *</label><input id="appointment-time" name="hora" type="time" value="09:00" required></div>
       <div class="field wide"><label for="appointment-bike">Moto registrada (opcional)</label><select id="appointment-bike" name="motoId"><option value="">Sin seleccionar</option>${bikes}</select></div>
       <div class="field"><label for="appointment-client">Cliente *</label><input id="appointment-client" name="cliente" required maxlength="100"></div>
       <div class="field"><label for="appointment-phone">Teléfono</label><input id="appointment-phone" name="telefono" type="tel" maxlength="24"></div>
       <div class="field wide"><label for="appointment-reason">Motivo de la cita *</label><textarea id="appointment-reason" name="motivo" required maxlength="350" rows="3"></textarea></div>
       <div class="field wide"><label for="appointment-tech">Mecánico asignado</label><input id="appointment-tech" name="tecnico" maxlength="80"></div>`,
      (formData) => {
        const appointment = Object.fromEntries(formData);
        appointment.id = crypto.randomUUID();
        appointment.estado = "Programada";
        appointment.creada = new Date().toISOString();
        data.citas.push(appointment);
        save();
        closeModal();
        renderOperations();
        notify("Cita agendada.");
      },
    );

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
      .map((part) => `<option value="${esc(part.id)}">${esc(part.nombre)} · ${part.stock} disponibles</option>`)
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

  /** Displays local export/import tools for a portable backup of all records. */
  function backupForm() {
    showForm(
      "Respaldo de datos",
      `<div class="field wide"><p>La copia incluye motos, órdenes, cotizaciones, repuestos, citas, gastos y movimientos guardados en este navegador. Guarda el archivo en un lugar seguro.</p></div>
       <div class="field wide"><button type="button" class="btn light" id="export-backup">Descargar copia JSON</button></div>
       <div class="field wide"><label for="import-backup">Restaurar copia JSON</label><input id="import-backup" type="file" accept="application/json,.json"><small>La restauración reemplaza los datos actuales de este navegador. Exporta una copia antes de continuar.</small></div>`,
      () => {},
    );
    $("#form .actions .btn:not(.light)")?.remove();
    $("#export-backup").onclick = exportBackup;
    $("#import-backup").onchange = importBackup;
  }

  /** Downloads the complete local dataset as a dated JSON file. */
  function exportBackup() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `jbiker-respaldo-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    notify("Copia descargada.");
  }

  /** Validates a selected backup before replacing the current local dataset. */
  async function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      const required = ["motos", "partes", "cotizaciones"];
      if (!required.every((key) => Array.isArray(imported[key]))) {
        throw new Error("El archivo no parece una copia de JBiker.");
      }
      if (!confirm("La copia reemplazará todos los datos actuales de este navegador. ¿Continuar?")) return;
      for (const key of ["motos", "partes", "cotizaciones", "ordenes", "citas", "gastos", "compras", "movimientosInventario"]) {
        data[key] = Array.isArray(imported[key]) ? imported[key] : [];
      }
      save();
      closeModal();
      render();
      renderOperations();
      notify("Copia restaurada en este navegador.");
    } catch (error) {
      notify(error.message || "No se pudo leer la copia.");
    } finally {
      event.target.value = "";
    }
  }

  /** Builds an agenda sorted by date/time with simple status controls. */
  function renderAgenda() {
    const host = $("#appointments-list");
    if (!host) return;
    const records = data.citas
      .slice()
      .sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`));
    host.innerHTML = records.length
      ? records.map((appointment) => {
          const bike = getMoto(appointment.motoId);
          return `<article class="card ops-card"><div class="ops-card-head"><div><b>${esc(appointment.fecha)} · ${esc(appointment.hora)}</b><h3>${esc(appointment.cliente)}</h3><small>${bike ? `${esc(bike.placa)} · ` : ""}${esc(appointment.motivo)}</small></div><span class="badge ${appointment.estado === "Programada" ? "pending" : ""}">${esc(appointment.estado)}</span></div><div class="ops-card-actions"><small>${esc(appointment.telefono || "Sin teléfono")}${appointment.tecnico ? ` · Mecánico: ${esc(appointment.tecnico)}` : ""}</small><select aria-label="Estado de cita" data-appointment-state="${esc(appointment.id)}"><option ${appointment.estado === "Programada" ? "selected" : ""}>Programada</option><option ${appointment.estado === "Confirmada" ? "selected" : ""}>Confirmada</option><option ${appointment.estado === "Atendida" ? "selected" : ""}>Atendida</option><option ${appointment.estado === "Cancelada" ? "selected" : ""}>Cancelada</option></select>${appointment.estado !== "Atendida" && appointment.estado !== "Cancelada" ? `<button class="btn light" data-remind-appointment="${esc(appointment.id)}">Recordar por WhatsApp</button><button class="btn light" data-receive-appointment="${esc(appointment.id)}">Recibir esta moto</button>` : ""}<button class="text-button" data-delete-appointment="${esc(appointment.id)}">Eliminar</button></div></article>`;
        }).join("")
      : '<div class="card ops-empty">No hay citas. Usa “Agendar cita” para organizar el ingreso de una moto.</div>';
  }

  /** Shows service history by motorcycle and highlights due maintenance reminders. */
  function renderHistory() {
    const host = $("#history-list");
    if (!host) return;
    const query = ($("#history-search")?.value || "").toLowerCase().trim();
    const bikes = data.motos.filter((bike) =>
      [bike.placa, bike.marca, bike.modelo, bike.cliente].join(" ").toLowerCase().includes(query),
    );
    host.innerHTML = bikes.length
      ? bikes.map((bike) => {
          const orders = (data.ordenes || [])
            .filter((order) => order.motoId === bike.id)
            .sort((a, b) => (b.recibido || "").localeCompare(a.recibido || ""));
          const dueKm = Number(bike.proximoMantenimientoKm) || 0;
          const currentKm = Number(bike.kilometrajeActual) || 0;
          const dueDate = bike.proximoMantenimientoFecha || "";
          const due = (dueKm && currentKm >= dueKm - 500) || (dueDate && dueDate <= dateAfter(14));
          const reminder = bike.proximoMantenimientoKm || bike.proximoMantenimientoFecha
            ? `<p class="maintenance-note ${due ? "maintenance-due" : ""}"><b>${due ? "Mantenimiento próximo" : "Próximo mantenimiento"}:</b> ${dueKm ? `${esc(dueKm.toLocaleString("es-CO"))} km` : ""}${dueKm && dueDate ? " · " : ""}${dueDate ? esc(date(dueDate)) : ""}</p>`
            : "";
          const serviceRows = orders.length
            ? orders.map((order) => `<li><b>${esc(date((order.recibido || "").slice(0, 10)))}</b> · ${esc(order.num)} · ${esc(order.estado)}${order.kilometraje !== "" ? ` · ${Number(order.kilometraje).toLocaleString("es-CO")} km` : ""}<br><span>${esc(order.diagnostico || order.motivo || "Sin diagnóstico registrado")}</span>${orderTotal(order) ? ` · ${cash(orderTotal(order))}` : ""}</li>`).join("")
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

  /** Summarizes collected payments, expenses and stock purchases as cash movement. */
  function renderFinance() {
    const host = $("#finance-content");
    if (!host) return;
    const paid = (data.ordenes || []).flatMap((order) => order.pagos || []).reduce((sum, payment) => sum + Number(payment.valor || 0), 0);
    const expenses = data.gastos.reduce((sum, item) => sum + Number(item.valor || 0), 0);
    const receivedPurchases = data.compras.filter((item) => item.estado !== "Pedido al proveedor");
    const purchases = receivedPurchases.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const pendingPurchases = data.compras.filter((item) => item.estado === "Pedido al proveedor");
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
    const recent = [
      ...data.gastos.map((item) => ({ fecha: item.fecha, tipo: "Gasto", detalle: `${item.categoria} · ${item.detalle}`, valor: -Number(item.valor || 0) })),
      ...receivedPurchases.map((item) => ({ fecha: item.recibido || item.fecha, tipo: "Compra recibida", detalle: `${data.partes.find((part) => part.id === item.parteId)?.nombre || "Repuesto"}${item.proveedor ? ` · ${item.proveedor}` : ""}`, valor: -Number(item.total || 0) })),
      ...(data.ordenes || []).flatMap((order) => (order.pagos || []).map((payment) => ({ fecha: payment.fecha, tipo: "Pago recibido", detalle: `${order.num} · ${order.cliente} · ${payment.medio}`, valor: Number(payment.valor || 0) }))),
    ].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
    host.innerHTML = `<div class="ops-stats"><article class="stat"><label>Pagos recibidos</label><b>${cash(paid)}</b></article><article class="stat"><label>Gastos registrados</label><b>${cash(expenses)}</b></article><article class="stat"><label>Compras recibidas</label><b>${cash(purchases)}</b></article><article class="stat"><label>Flujo neto registrado</label><b>${cash(balance)}</b></article><article class="stat"><label>Mano de obra cotizada</label><b>${cash(laborRevenue)}</b></article><article class="stat"><label>Comisiones estimadas</label><b>${cash(commissions)}</b></article><article class="stat"><label>Costo de repuestos usados</label><b>${cash(partsCost)}</b></article></div><p class="local-data-note">Mano de obra se calcula desde conceptos clasificados en cotizaciones. Comisiones solo se estiman cuando la orden tiene un porcentaje asignado. Los reportes son operativos, no contables ni fiscales.</p><div class="ops-actions"><button class="btn" data-expense>＋ Registrar gasto</button><button class="btn light" data-purchase>＋ Registrar compra o pedido</button><button class="btn light" data-backup>Respaldo de datos</button></div>${pendingPurchases.length ? `<article class="card ops-table-wrap"><h2>Pedidos de repuestos pendientes</h2><div class="table"><table><thead><tr><th>Repuesto</th><th>Cantidad</th><th>Proveedor</th><th>Llegada estimada</th><th>Total</th><th>Acción</th></tr></thead><tbody>${pendingPurchases.map((item) => `<tr><td>${esc(data.partes.find((part) => part.id === item.parteId)?.nombre || "Repuesto")}</td><td>${Number(item.cantidad)}</td><td>${esc(item.proveedor || "—")}</td><td>${esc(item.llegadaEstimada || "—")}</td><td>${cash(item.total)}</td><td><button class="text-button" data-receive-purchase="${esc(item.id)}">Marcar recibido</button></td></tr>`).join("")}</tbody></table></div></article>` : ""}<article class="card ops-table-wrap"><h2>Movimientos recientes</h2><div class="table"><table><thead><tr><th>Fecha</th><th>Tipo</th><th>Detalle</th><th>Valor</th></tr></thead><tbody>${recent.map((item) => `<tr><td>${esc(String(item.fecha || "").slice(0, 10))}</td><td>${esc(item.tipo)}</td><td>${esc(item.detalle)}</td><td>${item.valor < 0 ? "−" : ""}${cash(Math.abs(item.valor))}</td></tr>`).join("") || '<tr><td colspan="4">Sin movimientos.</td></tr>'}</tbody></table></div></article><article class="card ops-table-wrap"><h2>Movimientos de inventario</h2><div class="table"><table><thead><tr><th>Fecha</th><th>Repuesto</th><th>Movimiento</th><th>Unidades</th><th>Detalle</th></tr></thead><tbody>${data.movimientosInventario.slice().reverse().slice(0, 40).map((item) => `<tr><td>${esc(String(item.fecha || "").slice(0, 10))}</td><td>${esc(item.nombre)}</td><td>${esc(item.tipo)}</td><td>${item.tipo === "Consumo" ? "−" : "+"}${Number(item.cantidad || 0)}</td><td>${esc(item.detalle || "")}</td></tr>`).join("") || '<tr><td colspan="5">Sin movimientos de inventario registrados.</td></tr>'}</tbody></table></div></article>`;
  }

  /** Renders a stage summary that opens the existing orders list filtered by state. */
  function renderBoard() {
    const host = $("#workboard");
    if (!host) return;
    const stages = ["Recibida", "Esperando aprobación", "Autorizada", "En reparación", "Esperando repuesto", "Lista para entregar", "Entregada"];
    host.innerHTML = stages.map((state) => {
      const orders = (data.ordenes || []).filter((order) => order.estado === state);
      return `<button class="card board-stage" data-board-stage="${esc(state)}"><span>${esc(state)}</span><b>${orders.length}</b><small>${orders.slice(0, 2).map((order) => esc(`${order.num} · ${getMoto(order.motoId)?.placa || "Moto"}`)).join("<br>") || "Sin órdenes"}</small></button>`;
    }).join("");
  }

  /** Adds the WhatsApp approval-request action to each expanded quote card. */
  function decorateQuoteActions() {
    for (const quote of data.cotizaciones) {
      const card = $$(".quote-fold").find((item) => item.querySelector("summary")?.textContent.includes(quote.num));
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
    renderFinance();
    renderBoard();
    decorateQuoteActions();
  }

  /** Opens WhatsApp with a clear approval/rejection reply request for a quote. */
  function requestQuoteApproval(quoteId) {
    const quote = data.cotizaciones.find((item) => item.id === quoteId);
    if (!quote) return;
    const bike = getMoto(quote.moto);
    const phone = String(quote.telefono || bike?.telefono || "").replace(/\D/g, "");
    if (!phone) {
      notify("Agrega el teléfono del cliente a la moto para solicitar la aprobación.");
      return;
    }
    const destination = phone.length === 10 ? `57${phone}` : phone;
    const message = `Hola ${quote.cliente}, te enviamos la cotización ${quote.num} de JBiker por ${cash(quoteTotal(quote))}. Para responder, escribe APROBADO o RECHAZADO e indica si tienes observaciones.`;
    window.open(`https://wa.me/${destination}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    quote.aprobacionSolicitada = new Date().toISOString();
    save();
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
    for (const item of data.gastos) rows.push([item.fecha, `Gasto: ${item.categoria}`, item.detalle, -Number(item.valor || 0)]);
    for (const item of data.compras.filter((purchase) => purchase.estado !== "Pedido al proveedor")) rows.push([item.recibido || item.fecha, "Compra", `${item.proveedor || ""} ${data.partes.find((part) => part.id === item.parteId)?.nombre || ""}`.trim(), -Number(item.total || 0)]);
    for (const order of data.ordenes || []) for (const payment of order.pagos || []) rows.push([payment.fecha, "Pago recibido", `${order.num} ${order.cliente} ${payment.medio}`, Number(payment.valor || 0)]);
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `jbiker-movimientos-${today()}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  window.renderOperations = renderOperations;
  const baseRender = window.render;
  window.render = function () {
    baseRender();
    renderOperations();
  };
  const baseGo = window.go;
  window.go = function (view) {
    baseGo(view);
    if (["agenda", "historial", "finanzas", "tablero"].includes(view)) renderOperations();
  };
  const baseRenderTables = window.renderTables;
  window.renderTables = function () {
    baseRenderTables();
    decorateQuoteActions();
  };

  document.addEventListener("click", (event) => {
    const target = event.target;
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
    const receiveAppointment = target.closest("[data-receive-appointment]");
    if (receiveAppointment) {
      const appointment = data.citas.find((item) => item.id === receiveAppointment.dataset.receiveAppointment);
      if (!appointment) return;
      const trigger = document.createElement("button");
      trigger.dataset.receive = "";
      trigger.hidden = true;
      document.body.append(trigger);
      trigger.click();
      trigger.remove();
      setTimeout(() => {
        const form = $("#form");
        const bike = $("#receive-bike");
        const reason = $("#receive-reason");
        const technician = $("#receive-tech");
        if (bike && appointment.motoId) bike.value = appointment.motoId;
        if (reason) reason.value = appointment.motivo || "";
        if (technician) technician.value = appointment.tecnico || "";
        if (form && !form.elements.namedItem("citaId")) {
          const input = document.createElement("input");
          input.type = "hidden";
          input.name = "citaId";
          input.value = appointment.id;
          form.append(input);
        }
      }, 0);
      return;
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
    if (removeAppointment && confirm("¿Eliminar esta cita?")) {
      data.citas = data.citas.filter((item) => item.id !== removeAppointment.dataset.deleteAppointment);
      save();
      renderOperations();
    }
  });

  document.addEventListener("change", (event) => {
    const status = event.target.closest("[data-appointment-state]");
    if (status) {
      const appointment = data.citas.find((item) => item.id === status.dataset.appointmentState);
      if (appointment) {
        appointment.estado = status.value;
        save();
        renderOperations();
      }
    }
    if (event.target.id === "history-search") renderHistory();
    if (event.target.id === "order-status-filter") window.renderOrders?.();
  });

  renderOperations();
})();
