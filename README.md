# JBiker Central

Aplicación web progresiva (PWA) para administrar motos, repuestos, cotizaciones y órdenes de trabajo del taller J Biker.

**Copyright © 2026 Jhon Zarate. Todos los derechos reservados.**  
**Desarrollador principal:** Jhon Zarate.

## Alcance

- Registro y edición de motos, datos del propietario y lectura asistida de la tarjeta de propiedad.
- Inventario de repuestos, cantidades, referencias y precios.
- Cotizaciones con varias líneas, cálculo automático, adicionales y creación de PDF para compartir.
- Órdenes de trabajo de recepción a entrega: diagnóstico, aprobación, reparación, consumo de repuestos y pagos.
- Interfaz adaptable a escritorio y teléfono e instalación como PWA.

## Estructura del código

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Estructura de pantallas, estilos responsive, datos iniciales, almacenamiento local, listas, navegación, formularios generales, editor de cotización, PDF y controles de instalación. |
| `moto-card.js` | Edición de motos, lectura local OCR/PDF417, extracción de campos y cotizaciones adicionales/marcado como entregadas. |
| `workflow.js` | Recepción de motos, órdenes de trabajo, vínculo y aprobación de cotizaciones, diagnóstico, repuestos usados, estado de reparación, entrega y pagos. |
| `service-worker.js` | Caché de archivos estáticos, soporte sin conexión y actualización del shell PWA. |
| `manifest.webmanifest` | Nombre, apariencia, iconos y modo de instalación de la PWA. |
| `icons/` | Iconos para pestaña, pantalla de inicio y modo adaptable. |

Los scripts son JavaScript clásico cargado al final de `index.html`: comparten el modelo `data` y utilidades (`save`, `render`, `go`, `notify`, `closeModal`, `escapeHtml`, `cash`, `quoteTotal`). `moto-card.js` y `workflow.js` amplían los formularios y el render con manejadores delegados; el flujo de cotización usa un editor dedicado porque necesita múltiples conceptos y cálculo de totales.

## Datos y modelo

La clave `jbiker-central` en `localStorage` contiene un objeto JSON:

- `motos`: propietario y contacto, placa, marca/línea/año, estado y datos identificadores reconocidos de la tarjeta.
- `partes`: nombre, referencia, compatibilidad, existencias y precio.
- `cotizaciones`: cliente, moto, fecha, estado, líneas, adicionales y total.
- `ordenes`: número OT, moto, recepción, observaciones, técnico, fotos comprimidas, diagnóstico, estado, repuestos consumidos, pagos y vínculo a la cotización.

`initial` aporta registros de demostración únicamente cuando el navegador no tiene datos guardados. Los datos no se sincronizan entre dispositivos y borrar los datos del navegador puede eliminarlos. No se almacenan las fotos de la tarjeta ni su lectura OCR; las fotos de recepción sí se comprimen y quedan en el registro local de la orden.

## Flujo de trabajo

1. **Recepción:** desde Órdenes se registra la moto, kilometraje, combustible, solicitudes, condición y fotos opcionales.
2. **Cotización:** se crea desde la orden o desde Cotizaciones. El cliente puede aprobarla o rechazarla; una adicional vuelve a dejarla pendiente.
3. **Orden autorizada:** una cotización aprobada se enlaza con la orden y habilita iniciar la reparación.
4. **Reparación:** se registra diagnóstico y trabajo autorizado; el consumo de repuestos descuenta inventario con validación de existencias.
5. **Lista para entregar:** requiere diagnóstico y trabajo registrados. Permite avisar al cliente por WhatsApp.
6. **Entrega y pago:** admite pago parcial o completo, deja visible el saldo y conserva el historial de pagos.

La orden es el registro operativo principal después de la recepción. Su vínculo con la cotización mantiene el mismo total; el estado de entrega se controla en la orden para evitar dos entregas independientes.

## Ejecutar y publicar

No requiere compilación ni dependencias de desarrollo. Abre `index.html` mediante un servidor estático con HTTPS para usar PWA, cámara y compartir archivos. GitHub Pages sirve la versión pública: <https://jzaratepinz.github.io/jbiker-central/>.

Para actualizar el cache offline, incrementa `CACHE_NAME` en `service-worker.js` y conserva en `SHELL` los archivos que necesita el arranque. Aumenta el parámetro `?v=` de scripts cuando cambien para evitar reutilizar versiones antiguas.

## OCR y PDF417

Tesseract.js (español) y ZXing Browser se cargan desde CDN al pedir la lectura. El procesamiento de imágenes ocurre en el dispositivo; la lectura no se garantiza en fotos borrosas, inclinadas, reflejadas o con poco contraste. Todos los campos se pueden corregir manualmente antes de guardar.

## Crédito

Copyright © 2026 Jhon Zarate. Todos los derechos reservados.  
Desarrollador principal: Jhon Zarate.

