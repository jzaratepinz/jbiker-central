# JBiker Central — mapa del código

**Copyright © 2026 Jhon Zarate · Desarrollador principal.** Todos los derechos reservados.

Esta guía explica qué contiene cada archivo, qué hace cada función y qué significa cada selector CSS. Las pantallas y acciones se definen en `index.html`; los estilos base están en `styles.css` y la capa visual de marca en `jbiker-theme.css`; la lógica está repartida en archivos JavaScript separados por función.

## Archivos

| Archivo | Qué contiene |
|---|---|
| `index.html` | Estructura de acceso, panel, navegación, secciones y formularios de cuenta/perfil. No incluye bloques CSS ni JavaScript inline. |
| `styles.css` | Estilos base de disposición, tipografía, estados, modales, formularios e impresión. |
| `jbiker-theme.css` | Sistema visual de marca responsive cargado después de los estilos base; carbón, naranja fuego y acentos metálicos. |
| `icons/jbiker-logo.png`, `icons/jbiker-emblem.png` | Logotipo transparente y emblema usados en la interfaz, la PWA y las cotizaciones. |
| `app.js` | Datos de motos, repuestos y cotizaciones; utilidades comunes; navegación; resumen con órdenes activas y citas de hoy; búsqueda; filtros; alta/edición de repuestos; confirmación de borrado. |
| `quotes.js` | Alta de cotización, plantillas, cálculo de totales, vista previa, creación/descarga del PDF y compartir por WhatsApp. |
| `moto-card.js` | Alta/edición de motos, validación de placa duplicada, lectura asistida OCR/PDF417 y trabajos adicionales de cotización. |
| `workflow.js` | Recepción, checklist, fotos, firma, cotización desde orden, diagnóstico, consumo de repuestos, temporizador, estados, pago y entrega. |
| `operations.js` | Agenda, historial, recordatorios, tablero, gastos, compras, caja, exportación y respaldo. |
| `cloud-sync.js` | Inicio/cierre de sesión, validación de administrador, sincronización Neon, perfil con avatar editable, permisos por sección y gestión de accesos de la cuenta principal. |
| `neon-config.js` | URLs públicas de Neon Auth y Data API. No contiene contraseña de base de datos. |
| `pwa.js` | Botón de instalación y registro del service worker. |
| `ui-controls.js` | Menú móvil, logo de regreso al resumen, Escape y cierre al tocar el fondo del modal. |
| `service-worker.js` | Caché de archivos de la PWA y actualización de cachés antiguas. |
| `manifest.webmanifest` | Nombre, descripción, iconos, colores y modo de instalación. |
| `neon/*.sql`, `supabase/*.sql` | Esquemas, acceso y políticas de seguridad de base de datos. `neon/admin-management.sql` es una migración separada. |

## Orden de carga

1. El navegador lee la estructura de `index.html` y carga `styles.css`.
2. `app.js` inicializa el estado y las funciones comunes.
3. `quotes.js`, `moto-card.js`, `workflow.js` y `operations.js` añaden sus pantallas y acciones al estado común.
4. `neon-config.js` define la configuración pública; `cloud-sync.js` inicia como módulo ES y deja el panel oculto hasta autenticar y autorizar la cuenta.
5. `pwa.js` y `ui-controls.js` conectan instalación y controles de interfaz.
6. Al cambiar datos, `save()` actualiza la copia local y emite `jbiker:data-changed`; Neon la sincroniza si hay sesión autorizada. Al cargar la instantánea de Neon se emite `jbiker:cloud-loaded`.

## Botones y acciones

Los atributos `data-*` permiten que el mismo listener atienda botones creados de nuevo al renderizar una tabla o tarjeta.

| Botón, ID o selector | Archivo que lo maneja | Qué hace |
|---|---|---|
| `data-view` | `app.js`, `ui-controls.js` | Abre una sección y actualiza el nombre activo; en móvil cierra el menú. |
| `#n-orders-open`, `#n-appointments-today` | `app.js` | Muestran órdenes aún no entregadas y citas pendientes para la fecha local del administrador. |
| `#home-logo` | `ui-controls.js` | Vuelve a Resumen y cierra el menú móvil. |
| `#menu-toggle` | `ui-controls.js` | Muestra/oculta la navegación móvil y actualiza `aria-expanded`. |
| `data-new="moto"` | `app.js`, `moto-card.js` | Abre el formulario de moto y lectura asistida. |
| `data-edit-moto` | `app.js`, `moto-card.js` | Abre la moto seleccionada con sus campos existentes. |
| `data-new="repuesto"` | `app.js` | Abre alta de repuesto; el stock inicial también queda en movimientos. |
| `data-edit-part` | `app.js` | Edita nombre, referencia, compatibilidad y precio. El stock se cambia con “＋ Stock” para conservar historial. |
| `data-addstock` | `app.js` | Pide unidades, rechaza cantidades no enteras/positivas y guarda el ajuste en movimientos. |
| `data-del` | `app.js` | Pide confirmación antes de borrar moto, repuesto o cotización. |
| `#find-bike`, `#find-part`, `#find-quote` | `app.js` | Filtra motos, repuestos o cotizaciones mientras se escribe. |
| `#filter-stock` | `app.js` | Alterna inventario completo y stock bajo. El umbral único es 4 unidades. |
| `#filter-quote` y `[data-status]` | `app.js` | Filtra cotizaciones; permite Pendiente, Aprobada o Rechazada. Entregada proviene de la orden. |
| `data-extra` | `moto-card.js` | Agrega trabajo o repuesto adicional a una cotización todavía no entregada. Devuelve la propuesta a Pendiente. |
| `data-create-order` | `workflow.js` | Convierte una cotización aprobada en una orden de trabajo vinculada. |
| `data-print` | `quotes.js` | Abre la vista de cotización con detalle, PDF y acciones para compartir. |
| `data-whatsapp` | `quotes.js` | Comparte el PDF mediante el menú del dispositivo cuando está disponible; en el modo alternativo descarga el archivo y abre WhatsApp para adjuntarlo. |
| `data-receive` | `workflow.js` | Abre recepción: moto, motivo, kilometraje, combustible, checklist, fotos, firma y aceptación. |
| `data-order-quote` | `workflow.js` | Crea una cotización asociada a la recepción y precarga cliente/moto. |
| `data-request-approval` | `operations.js` | Abre WhatsApp con una solicitud de aprobación; el administrador registra la respuesta manualmente. |
| `data-order-state` | `workflow.js` | Avanza o pausa/reanuda etapas de reparación; exige diagnóstico y trabajo para pasar a “Lista para entregar”. |
| `data-work-timer` | `workflow.js` | Inicia o pausa el temporizador de reparación. |
| `data-order-diagnosis` | `workflow.js` | Registra/edita diagnóstico y trabajo realizado. |
| `data-used-part` | `workflow.js` | Registra un repuesto consumido, valida existencias y descuenta stock. |
| `data-order-whatsapp` | `workflow.js` | Abre WhatsApp para avisar que la moto está lista. |
| `data-deliver-order` | `workflow.js` | Abre pago y entrega; registra abono, método de pago y próximo mantenimiento. Entrega la orden y actualiza la cotización vinculada. |
| `data-followup` | `workflow.js` | Abre mensaje de seguimiento postentrega en WhatsApp. |
| `data-new-appointment` | `operations.js` | Abre alta de cita. |
| `data-remind-appointment` | `operations.js` | Abre WhatsApp con fecha, hora y motivo de la cita; el administrador revisa y envía el mensaje. |
| `data-appointment-state` | `operations.js` | Cambia cita a Programada, Confirmada, Atendida o Cancelada. |
| `data-receive-appointment` | `operations.js` | Crea una recepción precargada desde la cita. |
| `data-delete-appointment` | `operations.js` | Pide confirmación antes de borrar la cita. |
| `data-history-reminder` | `operations.js` | Edita próximo mantenimiento por fecha y kilometraje. |
| `data-maintenance-whatsapp` | `operations.js` | Abre WhatsApp con un mensaje para agendar mantenimiento cuando la moto está próxima o vencida. |
| `data-board-stage` | `operations.js` | Abre Órdenes con la etapa seleccionada como filtro. |
| `data-expense` | `operations.js` | Abre alta de gasto. |
| `data-purchase` | `operations.js` | Abre compra/pedido de repuesto. |
| `data-receive-purchase` | `operations.js` | Marca recibido un pedido y suma las unidades al inventario. |
| `data-export-csv` | `operations.js` | Descarga movimientos como CSV. |
| `data-backup`, `#export-backup`, `#import-backup` | `operations.js` | Abre respaldo, descarga JSON o restaura una copia después de confirmar reemplazo. |
| `#install-app` | `pwa.js` | Invoca instalación del navegador o muestra pasos de instalación manual para iPhone. |
| `#auth-submit`, `#auth-mode-toggle` | `cloud-sync.js` | Inicia sesión o solicita una cuenta; las cuentas nuevas no acceden sin autorización. |
| `#dashboard-greeting` | `cloud-sync.js` | Saluda por el nombre del administrador con sesión activa. Usa el correo como alternativa si la cuenta no tiene nombre configurado. |
| `#forgot-password`, `#reset-request-form` | `cloud-sync.js` | Solicita por correo un enlace de recuperación para la cuenta administradora; el mensaje evita confirmar si una cuenta existe. |
| `#auth-back-to-signin` | `cloud-sync.js` | Vuelve al formulario de inicio sin solicitar un enlace. |
| `#reset-password-form` | `cloud-sync.js` | Recibe el token del enlace, valida y guarda la nueva contraseña en Neon Auth. |
| `#profile-open`, `#profile-close` | `cloud-sync.js` | Abre/cierra el panel de perfil. |
| `[data-profile-tab]`, `[data-profile-section]` | `cloud-sync.js` | Cambia entre Mi perfil y Administrar perfiles; la pestaña queda fija mientras se desplaza el panel. |
| `#profile-admin-tab` | `cloud-sync.js` | Muestra la administración de perfiles únicamente a la cuenta principal. |
| `#profile-photo-pick`, `#profile-photo` | `cloud-sync.js` | El lápiz del avatar abre el selector de imagen; la foto se reduce y se prepara antes de guardarla. |
| `#profile-save` | `cloud-sync.js` | Guarda el nombre y la foto. El correo de acceso se muestra como dato de cuenta y requiere flujo de Neon para cambiarse. |
| `#admin-profiles` | `cloud-sync.js` | Muestra perfiles autorizados con nombre, correo, rol y foto; solo se carga para el administrador principal. |
| `.admin-profile-edit` | `cloud-sync.js` | Abre con el lápiz nombre, correo de acceso (solo lectura), enlace para cambiar contraseña y permisos del administrador seleccionado. |
| `#admin-permissions-form`, `#admin-permissions-grid` | `cloud-sync.js` | Guarda el nombre y los permisos del administrador; Resumen siempre queda activo. |
| `#admin-profile-name`, `#admin-profile-email` | `cloud-sync.js` | Edita el nombre; muestra el correo de acceso como dato de solo lectura. Neon Auth aún no expone un flujo de cambio de correo en esta app. |
| `#admin-password-reset` | `cloud-sync.js` | Envía al correo del administrador seleccionado un enlace individual para que actualice su contraseña. |
| `#admin-editor-revoke` | `cloud-sync.js` | Revoca el acceso JBiker del perfil elegido; no elimina su cuenta Neon y pide confirmación. |
| `#admin-add` | `cloud-sync.js` | Autoriza una cuenta existente mediante la función de base de datos, solo si la sesión tiene rol principal. |
| `#cloud-signout` | `cloud-sync.js` | Espera las escrituras pendientes y cierra la sesión. |
| `#cancel` | Módulo del formulario abierto | Cierra el formulario sin guardar. |
| `#clear-signature` | `workflow.js` | Borra el dibujo de firma antes de crear la recepción. |
| `#add-line`, `#apply-template`, `.remove-line` | `quotes.js` | Añade un concepto, agrega una plantilla o quita una línea y recalcula el total. |
| `#do-download`, `#do-share`, `#close-print` | `quotes.js` | Descarga PDF, abre compartir o cierra la vista previa. |

## Formularios y campos obligatorios

| Formulario | Obligatorios | Opcionales / comportamiento |
|---|---|---|
| Acceso (`#auth-form`) | Correo, contraseña (mínimo 8). En modo solicitud, nombre. | Recuperación: correo válido; cambio desde enlace: token activo, contraseña nueva y confirmación (8–128 caracteres). La solicitud de cuenta no otorga acceso automáticamente. |
| Perfil (`#profile-form`) | Nombre. | Foto de perfil; se reduce en el dispositivo antes de guardarse. El correo se muestra como dato de cuenta. |
| Administración de perfiles (`#admin-form`) | Correo de cuenta Neon ya creada para autorizarla. | La cuenta principal edita nombre y permisos, envía enlaces de cambio de clave y revoca acceso. |
| Permisos (`#admin-permissions-form`) | Sección Resumen siempre activa. | Se guardan los accesos de Motos, Órdenes, Tablero, Repuestos, Cotizaciones, Agenda, Historial y Caja. Se aplican cuando el otro administrador vuelva a iniciar sesión. |
| Moto (`openMotoForm`) | Propietario, teléfono, placa, marca, línea, año modelo. | Cilindraje, color, clase, servicio, combustible, capacidad, motor y VIN/chasis; OCR solo propone valores. |
| Repuesto (`openForm`) | Nombre, referencia, aplicación y precio; al crear, existencias iniciales. | En edición no se modifica stock: usar ajuste para guardar movimiento. |
| Cotización (`openForm("cotizacion")`) | Moto, cliente, concepto, cantidad y valor unitario; total mayor a cero. | Teléfono, nota y plantilla de servicio. |
| Recepción (`receiveForm`) | Moto, motivo y confirmación de checklist con el cliente. | Kilometraje, combustible, mecánico, observaciones, hasta 3 fotos, firma. |
| Diagnóstico (`diagnosisForm`) | Diagnóstico y trabajo realizado. | Porcentaje de comisión. |
| Repuesto usado (`addPartForm`) | Repuesto de inventario y cantidad; stock suficiente. | Ninguno. |
| Entrega/pago (`deliveryForm`) | Valor recibido (no supera saldo) y medio de pago. | Nota y próximo mantenimiento; permite entrega con saldo pendiente. |
| Cita (`appointmentForm`) | Fecha, hora, cliente y motivo. | Moto, teléfono y mecánico. Seleccionar moto autocompleta cliente/teléfono. |
| Gasto (`expenseForm`) | Fecha, categoría, valor y detalle. | Medio de pago. |
| Compra (`purchaseForm`) | Repuesto, cantidad, costo unitario, fecha y estado. | Proveedor y fecha estimada. |
| Respaldo (`backupForm`) | Archivo JSON válido al restaurar. | Descargar copia; la restauración reemplaza datos tras confirmación. |
| Trabajo adicional (`openAdditionalForm`) | Concepto, cantidad y valor. | Solo antes de entregar la orden. |

## Funciones JavaScript

Las funciones privadas se nombran aquí para que sus referencias puedan buscarse con `Ctrl+F` en el archivo indicado.

| Archivo | Funciones | Responsabilidad |
|---|---|---|
| `app.js` | `save`, `cash`, `escapeHtml`, `getMoto`, `date`, `quoteTotal`, `closeModal`, `render`, `renderTables`, `go`, `openForm` | Guardar/sincronizar, formato seguro, búsqueda, vistas y alta/edición de repuestos. |
| `quotes.js` | `update`, `addLine`, `notify`, `pdfEscape`, `wrapPdfText`, `makeQuotePdfFile`, `downloadQuotePdf`, `shareQuotePdf`, `printQuote`; auxiliares `text`, `rule`, `tableHeader`, `startPage`, `savePage` | Editar conceptos, calcular, dibujar páginas PDF, descargar, compartir y mostrar cotización. |
| `moto-card.js` | `loadScript`, `openMotoForm`, `openAdditionalForm`, `normalizeText`, `extractSection`, `readVehicleCard`; auxiliares `loadImageCanvas`, `rotateCanvas`, `thresholdCanvas`, `cardStrip`, `firstWords`, `take`, `parseCardFields`, `readPdf417`, `setReadStatus` | Leer frente/reverso, normalizar OCR, llenar campos editables y gestionar datos de moto/adicionales. |
| `workflow.js` | `nextNumber`, `compressPhoto`, `receiveForm`, `quoteFromOrder`, `addPartForm`, `diagnosisForm`, `deliveryForm`, `renderOrders`, `syncOrderQuotes`, `decorateQuotes`, `createOrderFromQuote`; auxiliares `findOrder`, `linkedQuote`, `total`, `paid`, `balance`, `bikeName`, `point` | Orquestar estados de orden, archivos de recepción, pagos e inventario consumido. |
| `operations.js` | `showForm`, `dateAfter`, `appointmentForm`, `expenseForm`, `purchaseForm`, `backupForm`, `exportBackup`, `importBackup`, `renderAgenda`, `renderHistory`, `maintenanceForm`, `renderFinance`, `renderBoard`, `decorateQuoteActions`, `requestQuoteApproval`, `remindAppointment`, `remindMaintenance`, `openWhatsApp`, `exportCsv`, `renderOperations`, `receivePurchase`; auxiliares `$`, `$$`, `today`, `orderById`, `orderTotal` | Agenda, recordatorios prellenados de WhatsApp, mantenimiento, caja, compras, exportaciones y tablero. WhatsApp abre el borrador; el administrador confirma el envío. |
| `cloud-sync.js` | `status`, `setCloudStatus`, `emptyData`, `normalizeData`, `setProfile`, `activateProfileTab`, `showApp`, `showGate`, `publishData`, `assertAdmin`, `upsertSnapshot`, `queueSnapshot`, `loadUserData`, `enterSession`, `setAuthMode`, `loadAdminProfiles`, `sendAdminPasswordReset`, `revokeAdminProfile` | Estado de sesión, acceso por rol, carga y persistencia Neon, pestañas del perfil, recuperación de contraseña y administración principal de perfiles autorizados. |
| `pwa.js` | manejador de `beforeinstallprompt`, `appinstalled`, clic de `#install-app` | Instala la PWA o presenta pasos manuales; registra el service worker. |
| `ui-controls.js` | manejadores de clic en fondo, Escape, `#menu-toggle`, `.nav` y `#home-logo` | Cierra ventanas y controla navegación móvil. |
| `service-worker.js` | manejadores `install`, `activate`, `fetch` | Precachea la carcasa, elimina cachés anteriores y entrega archivos offline. |

La gestión de perfiles necesita aplicar `neon/admin-management.sql` en Neon. La migración agrega la lista de perfiles, edición de nombres, permisos por sección y revocación de acceso; solo el rol principal puede guardar esos cambios. Los permisos se cargan al iniciar sesión y el Resumen siempre permanece disponible. Para cambiar la clave de otra persona, la cuenta principal envía un enlace de recuperación al correo de ese perfil; la persona define su propia clave. El correo de acceso se muestra como solo lectura porque el SDK de Neon usado por la app no implementa un flujo de cambio de correo verificado.

## Selectores CSS

Cada fila de la referencia generada al final incluye el selector exacto y las propiedades que modifica. Para entender propiedades habituales: `display` define distribución/visibilidad; `grid-*` y `flex-*` organizan filas/columnas; `position`, `inset`, `z-index` controlan capas; `width`, `height`, `max-*` limitan tamaño; `margin`, `padding`, `gap` separan contenido; `color`, `background`, `border`, `box-shadow` dan aspecto; `overflow` decide desplazamiento/recorte; `:hover`, `:focus`, `.active`, `[hidden]` describen estados.

### Catálogo completo de reglas y selectores

### Reglas responsive e impresión

- `@media print`: adapta los componentes de esa regla a ese ancho o medio.
- `@media(max-width:380px)`: adapta los componentes de esa regla a ese ancho o medio.
- `@media(max-width:650px)`: adapta los componentes de esa regla a ese ancho o medio.
- `@media(max-width:900px)`: adapta los componentes de esa regla a ese ancho o medio.

### Selector por selector

| Selector | Uso | Propiedades documentadas |
|---|---|---|
| `#app-shell[hidden]` | Ajuste visual del componente seleccionado. Propiedades: `display`. |
| `#bg` | Ajuste visual del componente seleccionado. Propiedades: `background, display, padding, position`. |
| `#modal-title` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display`. |
| `*` | Variables y reglas base del documento. Propiedades: `box-sizing`. |
| `.actions` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display, gap, grid-column, justify-content, margin-top`. |
| `.app` | Ajuste visual del componente seleccionado. Propiedades: `display, grid-template-columns, min-height`. |
| `.app-credit` | Crédito de autoría. Propiedades: `border-top, color, font-size, margin, padding, text-align`. |
| `.auth-actions` | Acceso, sesión y solicitud de cuenta. Propiedades: `display, gap, margin-top`. |
| `.auth-brand` | Acceso, sesión y solicitud de cuenta. Propiedades: `align-items, display, gap, margin-bottom`. |
| `.auth-brand b` | Acceso, sesión y solicitud de cuenta. Propiedades: `display`. |
| `.auth-brand small` | Acceso, sesión y solicitud de cuenta. Propiedades: `color, display, font-size`. |
| `.auth-card` | Acceso, sesión y solicitud de cuenta. Propiedades: `background, border, border-radius, box-shadow, padding, width`. |
| `.auth-card h1` | Acceso, sesión y solicitud de cuenta. Propiedades: `font-size, margin`. |
| `.auth-card>p` | Acceso, sesión y solicitud de cuenta. Propiedades: `color, font-size`. |
| `.auth-credit` | Acceso, sesión y solicitud de cuenta. Propiedades: `color, display, font-size, margin-top, text-align`. |
| `.auth-form` | Acceso, sesión y solicitud de cuenta. Propiedades: `display, gap`. |
| `.auth-form button` | Acceso, sesión y solicitud de cuenta. Propiedades: `min-height`. |
| `.auth-form input` | Acceso, sesión y solicitud de cuenta. Propiedades: `border, border-radius, font, padding, width`. |
| `.auth-form label` | Acceso, sesión y solicitud de cuenta. Propiedades: `color, display, font-size, gap`. |
| `.auth-form[hidden]` | Acceso, sesión y solicitud de cuenta. Propiedades: `display`. |
| `.auth-gate` | Acceso, sesión y solicitud de cuenta. Propiedades: `background, display, min-height, padding, place-items`. |
| `.auth-gate[hidden]` | Acceso, sesión y solicitud de cuenta. Propiedades: `display`. |
| `.auth-link` | Acceso, sesión y solicitud de cuenta. Propiedades: `background, border, color, cursor, font-weight, padding`. |
| `.auth-status` | Acceso, sesión y solicitud de cuenta. Propiedades: `color, margin, min-height`. |
| `.auth-status[data-error=true]` | Acceso, sesión y solicitud de cuenta. Propiedades: `color`. |
| `.badge` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `background, border-radius, color, font-size, padding`. |
| `.board-stage` | Órdenes, inspección, estado y tablero. Propiedades: `border-radius, cursor, display, gap, padding, text-align`. |
| `.board-stage b` | Órdenes, inspección, estado y tablero. Propiedades: `font-size`. |
| `.board-stage small` | Órdenes, inspección, estado y tablero. Propiedades: `color, font-size, line-height`. |
| `.board-stage span` | Órdenes, inspección, estado y tablero. Propiedades: `color, font-size`. |
| `.board-stage:hover` | Órdenes, inspección, estado y tablero. Propiedades: `border-color`. |
| `.brand` | Marca y navegación lateral/móvil. Propiedades: `align-items, display, font-weight, gap, padding`. |
| `.brand small` | Marca y navegación lateral/móvil. Propiedades: `color, display, font-size, font-weight`. |
| `.btn` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `background, border, border-radius, color, cursor, font-weight, padding`. |
| `.btn.light` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `background, border`. |
| `.card` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `background, border, border-radius, min-width`. |
| `.card h2` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `font-size, margin`. |
| `.card-file` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `display, font-weight, gap`. |
| `.card-file input` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `min-width, width`. |
| `.card-head` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `align-items, border-bottom, display, flex-wrap, gap, justify-content, padding`. |
| `.card-head small` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `color, display, font-size, margin-top`. |
| `.card-head>div` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `flex, min-width`. |
| `.card-reader` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `background, border, border-radius, grid-column, padding`. |
| `.card-reader h3` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `margin`. |
| `.card-reader p` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `color, margin`. |
| `.card-reader-files` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `display, gap, grid-template-columns`. |
| `.cloud-account` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `color, display, font-size, max-width, overflow, text-overflow, white-space`. |
| `.cloud-status` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `color, display, font-size, white-space`. |
| `.cloud-status[data-state=error]` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `color`. |
| `.developer-credit` | Marca y navegación lateral/móvil. Propiedades: `color, display, font-size, margin-top`. |
| `.field` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display, gap`. |
| `.field input` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `border, border-radius, padding`. |
| `.field label` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `color, font-size`. |
| `.field select` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `border, border-radius, padding`. |
| `.field textarea` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `border, border-radius, font, padding, resize, width`. |
| `.field.wide` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `grid-column`. |
| `.flow-step` | Órdenes, inspección, estado y tablero. Propiedades: `background, border, border-radius, color, flex, font-size, padding`. |
| `.flow-step.current` | Órdenes, inspección, estado y tablero. Propiedades: `background, border-color, color, font-weight`. |
| `.flow-step.passed` | Órdenes, inspección, estado y tablero. Propiedades: `background, border-color, color`. |
| `.foot` | Marca y navegación lateral/móvil. Propiedades: `border, border-radius, color, display, font-size, margin-top, padding`. |
| `.foot b` | Marca y navegación lateral/móvil. Propiedades: `color`. |
| `.form` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display, gap, grid-template-columns`. |
| `.form-help` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `color, font-size`. |
| `.history-card` | Agenda, historial, caja, compra y respaldo. Propiedades: `overflow, padding`. |
| `.history-card summary` | Agenda, historial, caja, compra y respaldo. Propiedades: `align-items, cursor, display, flex-direction, gap, justify-content, padding`. |
| `.history-card summary small` | Agenda, historial, caja, compra y respaldo. Propiedades: `color`. |
| `.history-content` | Agenda, historial, caja, compra y respaldo. Propiedades: `padding`. |
| `.history-content li` | Agenda, historial, caja, compra y respaldo. Propiedades: `margin`. |
| `.history-content li span` | Agenda, historial, caja, compra y respaldo. Propiedades: `color`. |
| `.history-content ul` | Agenda, historial, caja, compra y respaldo. Propiedades: `padding-left`. |
| `.install-btn` | Barra superior, ruta actual e instalación PWA. Propiedades: `font-size, padding, white-space`. |
| `.install-help` | Ajuste visual del componente seleccionado. Propiedades: `display`. |
| `.install-help li` | Ajuste visual del componente seleccionado. Propiedades: `margin`. |
| `.install-help ol` | Ajuste visual del componente seleccionado. Propiedades: `padding-left`. |
| `.install-help p` | Ajuste visual del componente seleccionado. Propiedades: `color, font-size`. |
| `.intake-checklist` | Órdenes, inspección, estado y tablero. Propiedades: `background, border-radius, display, gap, grid-template-columns, padding`. |
| `.intake-checklist label` | Órdenes, inspección, estado y tablero. Propiedades: `font-size`. |
| `.label` | Ajuste visual del componente seleccionado. Propiedades: `color, display, font-size, letter-spacing, padding`. |
| `.line-row` | Cotización, edición de conceptos y salida PDF. Propiedades: `display, gap, grid-template-columns, margin`. |
| `.line-row .concept` | Cotización, edición de conceptos y salida PDF. Propiedades: `grid-column`. |
| `.line-row input` | Cotización, edición de conceptos y salida PDF. Propiedades: `border, border-radius, min-width, padding, width`. |
| `.linked-order-note` | Órdenes, inspección, estado y tablero. Propiedades: `color, display, font-size, margin`. |
| `.list` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `padding`. |
| `.list-item` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `border-bottom, display, font-size, gap, justify-content, padding`. |
| `.list-item:last-child` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `border`. |
| `.local-data-note` | Ajuste visual del componente seleccionado. Propiedades: `color, font-size, margin`. |
| `.low` | Ajuste visual del componente seleccionado. Propiedades: `background, color`. |
| `.maintenance-due` | Agenda, historial, caja, compra y respaldo. Propiedades: `background, color`. |
| `.maintenance-note` | Agenda, historial, caja, compra y respaldo. Propiedades: `background, border-radius, font-size, padding`. |
| `.mark` | Marca y navegación lateral/móvil. Propiedades: `background, border-radius, color, display, font-size, height, place-items, width`. |
| `.menu-toggle` | Marca y navegación lateral/móvil. Propiedades: `align-items, background, border, border-radius, color, cursor, display, font-size, justify-content, letter-spacing, line-height, min-height, min-width, padding`. |
| `.modal` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `background, border-radius, box-shadow, display, flex-direction, height, margin, max-height, overflow, overflow-y, padding, padding-bottom, width`. |
| `.modal form.form` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `align-content, flex, min-height, overflow, overflow-y, overscroll-behavior, padding, scroll-padding-bottom`. |
| `.modal form.form .actions` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `background, border-top, bottom, display, justify-content, margin-bottom, padding, padding-bottom, position, z-index`. |
| `.modal form.form .actions button` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `flex, min-height`. |
| `.modal h2` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `margin`. |
| `.modal-bg` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `align-items, background, display, inset, justify-content, overflow, overflow-y, overscroll-behavior, padding, position, z-index`. |
| `.modal-bg.open` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display`. |
| `.modal-close` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `background, border, border-radius, color, cursor, flex, flex-basis, font-size, height, line-height, width`. |
| `.modal-head` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `align-items, background, border-bottom, display, flex, gap, justify-content, padding, position, top, z-index`. |
| `.modal-head h2` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `font-size, margin`. |
| `.nav` | Marca y navegación lateral/móvil. Propiedades: `display, gap, grid-template-columns, height`. |
| `.nav button` | Marca y navegación lateral/móvil. Propiedades: `align-items, background, border, border-radius, color, cursor, display, flex-direction, font-size, gap, height, justify-content, line-height, min-width, overflow, padding, text-align, white-space, width`. |
| `.nav button.active` | Marca y navegación lateral/móvil. Propiedades: `background, box-shadow, color`. |
| `.nav button:hover` | Marca y navegación lateral/móvil. Propiedades: `background, color`. |
| `.nav-icon` | Marca y navegación lateral/móvil. Propiedades: `display, font-size, line-height`. |
| `.nav-label` | Marca y navegación lateral/móvil. Propiedades: `display, font-size, max-width, overflow, text-overflow, white-space`. |
| `.no-print` | Ajuste visual del componente seleccionado. Propiedades: `display`. |
| `.ops-actions` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `align-items, display, flex-wrap, gap, justify-content, margin`. |
| `.ops-card` | Agenda, historial, caja, compra y respaldo. Propiedades: `padding`. |
| `.ops-card h3` | Agenda, historial, caja, compra y respaldo. Propiedades: `font-size, margin`. |
| `.ops-card small` | Agenda, historial, caja, compra y respaldo. Propiedades: `color, font-size`. |
| `.ops-card-actions` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `align-items, display, flex-direction, flex-wrap, gap, justify-content, margin-top`. |
| `.ops-card-actions button` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `min-height, width`. |
| `.ops-card-actions select` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `background, border, border-radius, min-height, padding, width`. |
| `.ops-card-head` | Agenda, historial, caja, compra y respaldo. Propiedades: `align-items, display, flex-wrap, gap, justify-content`. |
| `.ops-empty` | Agenda, historial, caja, compra y respaldo. Propiedades: `color, font-size, padding, text-align`. |
| `.ops-list` | Agenda, historial, caja, compra y respaldo. Propiedades: `display, gap`. |
| `.ops-stats` | Agenda, historial, caja, compra y respaldo. Propiedades: `display, gap, grid-template-columns`. |
| `.ops-table-wrap` | Agenda, historial, caja, compra y respaldo. Propiedades: `margin, padding`. |
| `.ops-table-wrap .table` | Agenda, historial, caja, compra y respaldo. Propiedades: `overflow-x`. |
| `.ops-table-wrap h2` | Agenda, historial, caja, compra y respaldo. Propiedades: `margin`. |
| `.order-actions` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `align-items, display, flex-wrap, gap, margin-top`. |
| `.order-actions .btn` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `min-height`. |
| `.order-card` | Órdenes, inspección, estado y tablero. Propiedades: `min-width, padding`. |
| `.order-details` | Órdenes, inspección, estado y tablero. Propiedades: `border-top, font-size, padding-top`. |
| `.order-details p` | Órdenes, inspección, estado y tablero. Propiedades: `margin`. |
| `.order-details small` | Órdenes, inspección, estado y tablero. Propiedades: `color, font-size`. |
| `.order-details>span` | Órdenes, inspección, estado y tablero. Propiedades: `color, display, font-size, margin`. |
| `.order-empty` | Órdenes, inspección, estado y tablero. Propiedades: `padding, text-align`. |
| `.order-empty p` | Órdenes, inspección, estado y tablero. Propiedades: `color`. |
| `.order-flow` | Órdenes, inspección, estado y tablero. Propiedades: `display, gap, overflow-x, padding, scrollbar-width`. |
| `.order-head` | Órdenes, inspección, estado y tablero. Propiedades: `align-items, display, gap, justify-content`. |
| `.order-head h2` | Órdenes, inspección, estado y tablero. Propiedades: `font-size, margin`. |
| `.order-head small` | Órdenes, inspección, estado y tablero. Propiedades: `color, font-size`. |
| `.order-number` | Órdenes, inspección, estado y tablero. Propiedades: `color, font-size, font-weight`. |
| `.order-photos` | Órdenes, inspección, estado y tablero. Propiedades: `display, gap, margin, overflow-x`. |
| `.order-photos img` | Órdenes, inspección, estado y tablero. Propiedades: `border, border-radius, height, object-fit, width`. |
| `.order-summary` | Órdenes, inspección, estado y tablero. Propiedades: `color, font-size, margin`. |
| `.orders-list` | Órdenes, inspección, estado y tablero. Propiedades: `display, gap`. |
| `.part-reference` | Ajuste visual del componente seleccionado. Propiedades: `color, display`. |
| `.pending` | Ajuste visual del componente seleccionado. Propiedades: `background, color`. |
| `.print-brand` | Marca y navegación lateral/móvil. Propiedades: `align-items, border-bottom, display, gap, padding-bottom`. |
| `.print-brand b` | Marca y navegación lateral/móvil. Propiedades: `display`. |
| `.print-brand small` | Marca y navegación lateral/móvil. Propiedades: `color, display, font-size`. |
| `.print-footer` | Marca y navegación lateral/móvil. Propiedades: `border-top, color, display, font-size, margin-top, padding-top, text-align`. |
| `.print-form` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display`. |
| `.print-form .actions` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display`. |
| `.print-form .table` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `overflow`. |
| `.print-form table` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `white-space`. |
| `.print-info` | Cotización, edición de conceptos y salida PDF. Propiedades: `display, gap, grid-template-columns, padding`. |
| `.print-info b` | Cotización, edición de conceptos y salida PDF. Propiedades: `color, display, font-size`. |
| `.print-info span` | Cotización, edición de conceptos y salida PDF. Propiedades: `font-size`. |
| `.print-note` | Cotización, edición de conceptos y salida PDF. Propiedades: `color, font-size`. |
| `.print-total` | Cotización, edición de conceptos y salida PDF. Propiedades: `display, justify-content, padding`. |
| `.print-total b` | Cotización, edición de conceptos y salida PDF. Propiedades: `font-size`. |
| `.profile-avatar` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `background, border-radius, height, object-fit, width`. |
| `.profile-avatar-fallback` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `background, border-radius, color, display, font-weight, height, object-fit, place-items, width`. |
| `.profile-card` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `background, border-radius, box-shadow, max-height, overflow, padding, width`. |
| `.profile-card h2` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `margin`. |
| `.profile-kicker` | Encabezado pequeño que identifica el panel de cuenta JBiker. Propiedades: `color, font-size, font-weight, letter-spacing`. |
| `.profile-close` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `border, border-radius, cursor, font-size, height, width`. |
| `.profile-form` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `display, gap, margin-top`. |
| `.profile-form input` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `border, border-radius, font, padding, width`. |
| `.profile-form label` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `display, font-size, gap`. |
| `.profile-head` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `align-items, display, gap, justify-content`. |
| `.profile-message` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `color, font-size, min-height`. |
| `.profile-message[data-error=true]` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `color`. |
| `.profile-note` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `color, font-size`. |
| `.profile-open` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `align-items, background, border, border-radius, color, cursor, display, gap, padding, padding-right`. |
| `.profile-open #profile-name-short` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `display`. |
| `.profile-open img` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `background, border-radius, color, display, font-weight, height, object-fit, place-items, width`. |
| `.profile-panel` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `background, display, inset, padding, place-items, position, z-index`. |
| `.profile-panel[hidden]` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `display`. |
| `.profile-row` | Perfil, contraseña, rol principal o estado de sincronización. Propiedades: `align-items, display, gap`. |
| `.profile-summary` | Resume el nombre, foto y rol de la cuenta activa. Propiedades: `align-items, background, border, border-radius, display, gap, min-height, padding`. |
| `.profile-summary-copy` | Agrupa nombre y rol junto a la foto en el encabezado del perfil. Propiedades: `display, gap, min-width`. |
| `.profile-avatar-placeholder` | Inicial visible cuando el administrador aún no ha cargado una foto. Propiedades: `background, border, border-radius, color, display, flex, font-size, font-weight, height, object-fit, place-items, width`. |
| `.profile-role` | Identifica si la cuenta es administrador principal o administrador. Propiedades: `background, border-radius, color, font-size, font-weight, max-width, padding, width`. |
| `.profile-tabs` | Barra fija de pestañas; mantiene ambas opciones visibles al desplazarse y se adapta al ancho disponible. Propiedades: `background, border, border-radius, box-shadow, display, flex-wrap, gap, max-width, min-width, overflow, padding, position, scrollbar-width, top, width, z-index`. |
| `.profile-tab` | Pestaña para cambiar entre Mi perfil y Administrar perfiles. Propiedades: `background, border, border-radius, color, cursor, flex, font, font-size, font-weight, min-height, overflow-wrap, padding, text-align, white-space`. |
| `.profile-tab.active` | Resalta el panel de perfil seleccionado. Propiedades: `background, border-color, box-shadow, color`. |
| `.profile-section` | Contenido de cada pestaña del perfil. Propiedades: `min-height`. |
| `.profile-section[hidden]` | Oculta los paneles de perfil que no están seleccionados. Propiedades: `display`. |
| `.profile-photo-picker` | Botón circular sobre el avatar que abre el selector de fotografía. Propiedades: `background, border, border-radius, cursor, display, flex, height, overflow, place-items, position, width`. |
| `.profile-photo-pencil` | Insignia de lápiz superpuesta al avatar. Propiedades: `background, border, border-radius, bottom, color, display, height, place-items, position, right, width`. |
| `.admin-profile-card` | Tarjeta de cuenta con correo, rol, accesos permitidos y lápiz. Propiedades: `align-items, background, border, border-radius, display, gap, grid-template-columns, padding`. |
| `.admin-profile-edit` | Lápiz que abre nombre, correo propio, cambio de clave y permisos del perfil. Propiedades: `border-radius, display, font-size, grid-column, grid-row, height, min-width, padding, place-items, width`. |
| `.admin-editor` | Editor desplegable de datos y permisos del perfil seleccionado. Propiedades: `background, border, border-radius, display, gap, padding`. |
| `.permissions-fieldset` | Agrupa controles de acceso para la barra lateral. Propiedades: `border, border-radius, display, gap, margin, min-width, padding`. |
| `.permissions-grid` | Acomoda las casillas de permiso en columnas responsive. Propiedades: `display, gap, grid-template-columns`. |
| `.permission-item` | Casilla redondeada para activar una sección. Propiedades: `align-items, background, border, border-radius, color, cursor, display, gap, min-height, padding`. |
| `.admin-editor-actions` | Acciones de guardar, cambiar clave, cancelar y revocar acceso. Propiedades: `align-items, display, flex-wrap, gap`. |
| `.quote` | Cotización, edición de conceptos y salida PDF. Propiedades: `min-width, overflow-wrap, padding`. |
| `.quote .text-button` | Cotización, edición de conceptos y salida PDF. Propiedades: `background, border, font-size, margin, min-height, padding`. |
| `.quote h3` | Cotización, edición de conceptos y salida PDF. Propiedades: `font-size, margin`. |
| `.quote select` | Cotización, edición de conceptos y salida PDF. Propiedades: `background, border, border-radius, display, font, margin, max-width, padding, width`. |
| `.quote small` | Cotización, edición de conceptos y salida PDF. Propiedades: `color`. |
| `.quote strong` | Cotización, edición de conceptos y salida PDF. Propiedades: `display, font-size, margin`. |
| `.quote-actions` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display, flex-wrap, gap, margin-top`. |
| `.quote-actions .text-button` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `margin`. |
| `.quote-chevron` | Cotización, edición de conceptos y salida PDF. Propiedades: `color, font-size, position, right, top, transform, transition`. |
| `.quote-content` | Cotización, edición de conceptos y salida PDF. Propiedades: `border-top, margin-top, padding-top`. |
| `.quote-content p` | Cotización, edición de conceptos y salida PDF. Propiedades: `font-size, margin`. |
| `.quote-content select` | Cotización, edición de conceptos y salida PDF. Propiedades: `background, border, border-radius, display, padding, width`. |
| `.quote-fold summary` | Cotización, edición de conceptos y salida PDF. Propiedades: `cursor, list-style, padding, position`. |
| `.quote-fold summary::-webkit-details-marker` | Marca y navegación lateral/móvil. Propiedades: `display`. |
| `.quote-fold[open] .quote-chevron` | Cotización, edición de conceptos y salida PDF. Propiedades: `transform`. |
| `.quote-summary-heading` | Cotización, edición de conceptos y salida PDF. Propiedades: `align-items, display, gap, justify-content, min-width`. |
| `.quote-summary-heading .badge` | Cotización, edición de conceptos y salida PDF. Propiedades: `flex`. |
| `.quote-summary-heading h3` | Cotización, edición de conceptos y salida PDF. Propiedades: `font-size, margin, overflow, text-overflow, white-space`. |
| `.quote-summary-meta` | Cotización, edición de conceptos y salida PDF. Propiedades: `align-items, display, gap, justify-content, margin-top, min-width`. |
| `.quote-summary-meta small` | Cotización, edición de conceptos y salida PDF. Propiedades: `overflow, text-overflow, white-space`. |
| `.quote-summary-meta strong` | Cotización, edición de conceptos y salida PDF. Propiedades: `flex, font-size`. |
| `.quote-total` | Cotización, edición de conceptos y salida PDF. Propiedades: `align-items, background, border-radius, display, font-size, justify-content, padding`. |
| `.quote-total strong` | Cotización, edición de conceptos y salida PDF. Propiedades: `font-size`. |
| `.quotes` | Cotización, edición de conceptos y salida PDF. Propiedades: `display, gap, grid-template-columns`. |
| `.reader-controls` | Lectura de tarjeta y controles OCR/PDF417. Propiedades: `align-items, display, flex-direction, gap, margin-top`. |
| `.reader-controls .btn` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `width`. |
| `.reader-controls span` | Lectura de tarjeta y controles OCR/PDF417. Propiedades: `color, font-size`. |
| `.reader-privacy` | Lectura de tarjeta y controles OCR/PDF417. Propiedades: `color, display, font-size, margin-top`. |
| `.remove-line` | Cotización, edición de conceptos y salida PDF. Propiedades: `background, border, border-radius, color, font-size, min-height`. |
| `.row` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `display, gap, grid-template-columns, margin-bottom`. |
| `.row>*` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `min-width`. |
| `.side` | Marca y navegación lateral/móvil. Propiedades: `background, bottom, color, display, flex-direction, height, left, padding, position, right, z-index`. |
| `.side.open` | Marca y navegación lateral/móvil. Propiedades: `border, border-radius, bottom, box-shadow, display, height, left, padding, position, right, top, width, z-index`. |
| `.side.open .nav` | Marca y navegación lateral/móvil. Propiedades: `display, gap, grid-template-columns, height`. |
| `.side.open .nav button` | Marca y navegación lateral/móvil. Propiedades: `display, flex-direction, font-size, gap, height, justify-content, overflow, padding, text-align, white-space, width`. |
| `.side.open .nav-icon` | Marca y navegación lateral/móvil. Propiedades: `font-size`. |
| `.side.open .nav-label` | Marca y navegación lateral/móvil. Propiedades: `font-size`. |
| `.signature-pad` | Órdenes, inspección, estado y tablero. Propiedades: `background, border, border-radius, display, height, max-width, touch-action, width`. |
| `.signature-preview` | Órdenes, inspección, estado y tablero. Propiedades: `border, border-radius, display, margin, max-height, object-fit, width`. |
| `.stat` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `background, border, border-radius, padding`. |
| `.stat b` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `display, font-size, margin-top`. |
| `.stat label` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `color, font-size`. |
| `.stats` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `display, gap, grid-template-columns, margin-bottom`. |
| `.table` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `max-width, min-width, overflow, overflow-x`. |
| `.table table` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `min-width`. |
| `.text-button` | Ajuste visual del componente seleccionado. Propiedades: `background, border, border-radius, color, cursor, font, font-weight, padding`. |
| `.text-button:hover` | Ajuste visual del componente seleccionado. Propiedades: `background`. |
| `.title` | Ajuste visual del componente seleccionado. Propiedades: `align-items, display, flex-wrap, gap, justify-content, margin-bottom`. |
| `.title .btn` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `font-size, max-width, padding`. |
| `.title h1` | Ajuste visual del componente seleccionado. Propiedades: `font-size, letter-spacing, margin`. |
| `.title p` | Ajuste visual del componente seleccionado. Propiedades: `color, font-size, margin`. |
| `.title>*` | Ajuste visual del componente seleccionado. Propiedades: `min-width`. |
| `.title>div` | Ajuste visual del componente seleccionado. Propiedades: `min-width`. |
| `.toast` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `background, border-radius, bottom, color, display, padding, position, right`. |
| `.toast.show` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `display`. |
| `.toolbar` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `display, gap, grid-template-columns, margin`. |
| `.toolbar input` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `background, border, border-radius, min-width, padding, width`. |
| `.toolbar select` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `background, border, border-radius, min-width, padding, width`. |
| `.top` | Barra superior, ruta actual e instalación PWA. Propiedades: `align-items, color, display, flex-wrap, font-size, gap, justify-content, margin-bottom`. |
| `.top-actions` | Barra superior, ruta actual e instalación PWA. Propiedades: `align-items, display, flex, font-size, gap, justify-content, width`. |
| `.top-actions #date` | Barra superior, ruta actual e instalación PWA. Propiedades: `display`. |
| `.top-brand` | Marca y navegación lateral/móvil. Propiedades: `align-items, background, border, color, cursor, display, font, font-weight, gap, padding, white-space`. |
| `.top-brand .mark` | Marca y navegación lateral/móvil. Propiedades: `border-radius, font-size, height, width`. |
| `.top-brand b` | Marca y navegación lateral/móvil. Propiedades: `font-size`. |
| `.top-brand:hover` | Marca y navegación lateral/móvil. Propiedades: `opacity`. |
| `.top-crumb` | Barra superior, ruta actual e instalación PWA. Propiedades: `color, font-size, max-width, overflow, text-overflow, white-space`. |
| `.top-left` | Barra superior, ruta actual e instalación PWA. Propiedades: `align-items, display, flex, gap, min-width`. |
| `.top>span` | Barra superior, ruta actual e instalación PWA. Propiedades: `flex`. |
| `.used-parts` | Órdenes, inspección, estado y tablero. Propiedades: `display, gap, margin`. |
| `.used-parts span` | Órdenes, inspección, estado y tablero. Propiedades: `color`. |
| `.view` | Ajuste visual del componente seleccionado. Propiedades: `display`. |
| `.view.active` | Ajuste visual del componente seleccionado. Propiedades: `display`. |
| `.workboard` | Órdenes, inspección, estado y tablero. Propiedades: `display, gap, grid-template-columns`. |
| `:root` | Variables y reglas base del documento. Propiedades: `--dark, --green, --line, --muted, background, color, font`. |
| `body` | Variables y reglas base del documento. Propiedades: `margin`. |
| `body>*:not(#bg)` | Ajuste visual del componente seleccionado. Propiedades: `display`. |
| `main` | Variables y reglas base del documento. Propiedades: `min-width, padding, padding-bottom`. |
| `table` | Tarjetas, tablas, filtros, listas e indicadores. Propiedades: `border-collapse, white-space, width`. |
| `td` | Ajuste visual del componente seleccionado. Propiedades: `border-bottom, font-size, padding, text-align`. |
| `th` | Ajuste visual del componente seleccionado. Propiedades: `border-bottom, color, font-size, font-weight, padding, text-align`. |
| `}


/* Mobile dialog: keep the title visible and the action row reachable above the safe area. */
@media(max-width:650px)` | Formularios, botones, ventanas emergentes y avisos. Propiedades: `-webkit-overflow-scrolling, align-items, background, border-radius, bottom, display, flex, flex-wrap, height, max-height, min-height, overflow-y, overscroll-behavior-x, padding, padding-bottom, position, width, z-index`. |

## Copyright en la interfaz

La pantalla de acceso, pie principal, pie del panel lateral, vista de impresión, cada página del PDF y los metadatos de instalación muestran **© 2026 Jhon Zarate · Desarrollador principal**. Los archivos de código, SQL y documentación llevan el mismo crédito en su encabezado o pie.
