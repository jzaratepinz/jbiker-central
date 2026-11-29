# JBiker Central

Aplicación web progresiva (PWA) para administrar motos, clientes, cotizaciones y operaciones del taller JBiker.

**Copyright © 2026 Jhon Zarate. Todos los derechos reservados.**
**Desarrollador principal:** Jhon Zarate.

## Funciones

- Registro y edición de motos, propietario y lectura asistida de tarjeta de propiedad.
- Inventario de repuestos, compatibilidad, existencias, ajustes manuales, compras y consumo por orden.
- Cotizaciones en PDF, adicionales, conceptos clasificados como mano de obra/repuesto, plantillas iniciales de servicios frecuentes y solicitud de aprobación por WhatsApp.
- Recepción con kilometraje, combustible, fotos, inspección por zonas y estado, constancia y firma opcional.
- Órdenes de trabajo con diagnóstico, reparación, estados, repuestos usados, entrega y pagos.
- Agenda de citas con estado, asignación y acceso a recepción de la moto.
- Historial por moto, recordatorios de mantenimiento y seguimiento post-entrega por WhatsApp.
- Tablero de trabajo por etapa y filtro de órdenes.
- Caja con pagos, gastos, compras, movimientos de inventario y exportación CSV.
- Respaldo de datos en JSON para descargar e importar manualmente.
- Interfaz responsive e instalable como PWA en móviles y escritorio.

## Estructura

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Pantallas, estilos responsive, navegación, datos iniciales, almacenamiento local, motos, repuestos, cotizaciones, PDF e instalación. |
| `moto-card.js` | Edición de motos, OCR/PDF417 asistido y acciones de cotización relacionadas con la moto. |
| `workflow.js` | Recepción, órdenes de trabajo, fotos, checklist, firma, aprobación local, reparación, consumos, entrega y pagos. |
| `operations.js` | Agenda, historial y recordatorios, tablero, compras, gastos, caja, inventario y respaldo/restauración. |
| `service-worker.js` | Caché sin conexión y actualización de archivos de la PWA. |
| `manifest.webmanifest` | Nombre, apariencia, iconos y modo de instalación. |
| `supabase/schema.sql` | Esquema inicial de datos con aislamiento RLS por taller para una futura sincronización. |
| `SUPABASE_SETUP.md` | Pasos y límites de seguridad para conectar Supabase cuando exista el proyecto JBiker. |
| `icons/` | Iconos para navegador, pantalla de inicio y modo adaptable. |

Los scripts clásicos se cargan al final de `index.html` y comparten el modelo `data` y utilidades globales (`save`, `render`, `go`, `notify`, `closeModal`, `escapeHtml`, `cash`).

## Flujo sugerido

1. Agenda una cita o registra directamente la recepción.
2. Documenta condición, accesorios, kilometraje, combustible y fotos; confirma el checklist con el cliente.
3. Prepara la cotización y solicita respuesta de aprobación por WhatsApp.
4. Registra aprobación/rechazo en el sistema y avanza la orden por el tablero.
5. Registra diagnóstico, trabajo y repuestos; actualiza el inventario.
6. Marca la moto lista, registra pagos y entrega; programa el siguiente mantenimiento.

La solicitud de aprobación abre WhatsApp con un mensaje para que el cliente responda. El administrador debe registrar el estado en JBiker; todavía no existe aprobación automática desde un enlace de cliente.

## Datos, respaldo y sincronización

Los datos se guardan en `localStorage` en el navegador/dispositivo actual. La opción **Respaldo de datos** descarga un JSON y permite importarlo manualmente en otro navegador. No hay sincronización multiusuario entre teléfonos ni almacenamiento en nube con el despliegue estático de GitHub Pages. El esquema de Supabase está preparado, pero JBiker aún no tiene un proyecto conectado; faltan crear el proyecto, habilitar autenticación, revisar roles/RLS, configurar el cliente e importar los respaldos locales.

Las fotografías de recepción se reducen y se guardan dentro del registro local. Las imágenes/documentos de lectura OCR se procesan en el dispositivo; se recomienda verificar y corregir manualmente los campos extraídos.

## Publicación

No requiere compilación ni dependencias de desarrollo. Para funciones PWA, cámara y compartir archivos se abre con HTTPS. Sitio público: <https://jzaratepinz.github.io/jbiker-central/>.

Al cambiar los scripts, actualiza sus parámetros `?v=` en `index.html` y `service-worker.js`, y aumenta `CACHE_NAME` para que la PWA reemplace los archivos almacenados en caché.

## Crédito

Copyright © 2026 Jhon Zarate. Todos los derechos reservados.
Desarrollador principal: Jhon Zarate.

