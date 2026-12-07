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
- Recordatorios de citas y mantenimientos próximos por WhatsApp; el administrador revisa y envía cada mensaje.
- Historial por moto y seguimiento post-entrega por WhatsApp.
- Resumen con órdenes activas y citas pendientes del día.
- Tablero de trabajo por etapa y filtro de órdenes.
- Caja con pagos, gastos, compras, movimientos de inventario y exportación CSV.
- Respaldo de datos en JSON para descargar e importar manualmente.
- Interfaz responsive e instalable como PWA en móviles y escritorio.
- Recuperación de contraseña del administrador por enlace enviado al correo y formulario seguro de nueva contraseña.

## Estructura

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Estructura HTML, formularios de acceso/perfil y contenedores de cada pantalla. No contiene CSS ni lógica inline. |
| `styles.css` | Estilos base, componentes y reglas responsive. |
| `jbiker-theme.css` | Rediseño visual JBiker: carbón, naranja fuego, acentos metálicos, perfil y facturas responsive. |
| `icons/jbiker-logo.png`, `icons/jbiker-emblem.png` | Logo transparente para la interfaz, las cotizaciones y los iconos instalables. |
| `app.js` | Modelo compartido, almacenamiento local, navegación, resumen, búsquedas, inventario y formularios de motos/repuestos. |
| `quotes.js` | Cotizaciones, conceptos, cálculos, vista previa, PDF, descarga y compartir por WhatsApp. |
| `pwa.js` | Instalación de la PWA y registro del service worker. |
| `ui-controls.js` | Menú móvil, logo de regreso al resumen, cierre de modales y tecla Escape. |
| `moto-card.js` | Edición de motos, OCR/PDF417 asistido y acciones de cotización relacionadas con la moto. |
| `workflow.js` | Recepción, órdenes de trabajo, fotos, checklist, firma, aprobación local, reparación, consumos, entrega y pagos. |
| `operations.js` | Agenda, historial y recordatorios, tablero, compras, gastos, caja, inventario y respaldo/restauración. |
| `service-worker.js` | Caché sin conexión y actualización de archivos de la PWA. |
| `manifest.webmanifest` | Nombre, apariencia, iconos y modo de instalación. |
| `neon/schema.sql` | Esquema inicial PostgreSQL para el proyecto Neon JBiker. |
| `neon/cloud-sync.sql` | Tabla JSON por usuario y políticas RLS para la sincronización Neon. |
| `neon/admin-management.sql` | Funciones para consultar perfiles, autorizar cuentas y revocar accesos desde el perfil principal. |
| `cloud-sync.js` | Inicio de sesión y sincronización local con Neon Data API. |
| `neon-config.js` | URL pública de Neon; no contiene secretos de PostgreSQL. |
| `NEON_SETUP.md` | Estado y pasos de configuración segura de Neon. |
| `supabase/schema.sql` | Esquema legado para la alternativa Supabase. |
| `icons/` | Iconos para navegador, pantalla de inicio y modo adaptable. |

Los módulos de navegador se cargan al final de `index.html`. Los módulos clásicos comparten el modelo `data` y utilidades (`save`, `render`, `go`, `notify`, `closeModal`, `escapeHtml`, `cash`); `cloud-sync.js` es módulo ES para cargar Neon Auth.

La guía [CODE_GUIDE.md](./CODE_GUIDE.md) cataloga los selectores CSS, botones, formularios, atributos `data-*`, funciones y flujo de carga. Cada archivo de código empieza con el crédito del desarrollador; la aplicación, el acceso, los PDFs y la documentación también lo muestran.

## Flujo sugerido

1. Agenda una cita o registra directamente la recepción.
2. Documenta condición, accesorios, kilometraje, combustible y fotos; confirma el checklist con el cliente.
3. Prepara la cotización y solicita respuesta de aprobación por WhatsApp.
4. Registra aprobación/rechazo en el sistema y avanza la orden por el tablero.
5. Registra diagnóstico, trabajo y repuestos; actualiza el inventario.
6. Marca la moto lista, registra pagos y entrega; programa el siguiente mantenimiento.

La solicitud de aprobación abre WhatsApp con un mensaje para que el cliente responda. El administrador debe registrar el estado en JBiker; todavía no existe aprobación automática desde un enlace de cliente.

## Datos, respaldo y sincronización

La app requiere iniciar sesión con una cuenta autorizada por el administrador principal. Neon Auth y Data API están activados; RLS bloquea las cuentas no autorizadas. La sincronización guarda una copia local y otra en Neon; antes de transferir datos previos del navegador, la app pide confirmación. El perfil permite guardar nombre y foto y cambiar la contraseña. El principal puede consultar perfiles, autorizar cuentas existentes, enviar a cada administrador un enlace de recuperación y revocar su acceso sin eliminar la cuenta Neon.

Las fotografías de recepción se reducen y se guardan dentro del registro local. Las imágenes/documentos de lectura OCR se procesan en el dispositivo; se recomienda verificar y corregir manualmente los campos extraídos.

## Publicación

No requiere compilación ni dependencias de desarrollo. Para funciones PWA, cámara y compartir archivos se abre con HTTPS. Sitio público: <https://jzaratepinz.github.io/jbiker-central/>.

Al cambiar los archivos estáticos, actualiza sus parámetros `?v=` en `index.html` y `service-worker.js`, y aumenta `CACHE_NAME` para que la PWA reemplace los archivos almacenados en caché.

## Crédito

Copyright © 2026 Jhon Zarate. Todos los derechos reservados.
Desarrollador principal: Jhon Zarate.
