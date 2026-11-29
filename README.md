# JBiker Central

Aplicación web instalable para administrar el taller J Biker.

## Funciones
- Registrar motos y consultar los datos de sus propietarios.
- Leer fotos del frente y reverso de la tarjeta: reconoce campos con OCR y prueba el código PDF417; el administrador revisa y corrige antes de guardar.
- Administrar repuestos, referencias, aplicaciones, precios y existencias.
- Preparar cotizaciones con varios conceptos, cantidades y precios unitarios.
- Marcar cotizaciones como entregadas y agregar trabajos o repuestos adicionales que se reflejan en el total y PDF actualizado.
- Gestionar órdenes de trabajo desde la recepción de una moto, cotización y aprobación hasta reparación, entrega y pagos.
- Convertir cotizaciones aprobadas en órdenes y registrar los repuestos usados para descontarlos del inventario.
- Registrar pagos parciales o completos y consultar el saldo pendiente de cada entrega.
- Autocompletar cliente al seleccionar una moto, calcular totales y generar una cotización PDF y compartirla por WhatsApp desde el teléfono.
- Diseño adaptable e instalación como PWA en Android y iPhone.

## Instalar
- Android: abre el sitio en Chrome y usa **Instalar app** o **Añadir a pantalla de inicio**.
- iPhone: abre el sitio en Safari, toca **Compartir**, elige **Añadir a pantalla de inicio** y activa **Abrir como app web**.

## Datos
Esta versión guarda registros localmente en cada navegador o instalación. La sincronización entre dispositivos se abordará en una etapa posterior.
## Compartir cotizaciones

Desde una cotización se puede generar el PDF y compartirlo con el menú nativo del teléfono, incluyendo WhatsApp cuando está disponible. Si el navegador no admite compartir archivos, descarga el PDF y abre WhatsApp con el mensaje listo para adjuntarlo manualmente.

## Lectura de tarjeta
La lectura de texto e intento de código se realizan en el dispositivo. La primera vez se necesita conexión para cargar las librerías de lectura en español; la foto no se envía al servidor. El administrador debe revisar los datos reconocidos y confirmar el guardado. El teléfono se ingresa manualmente.

## Registro de motos
Los datos requeridos para guardar son propietario, teléfono, placa, marca, línea y año. Cilindraje, color, servicio, motor y chasis se pueden revisar o completar si la tarjeta o la foto no los reconoce. Cada moto se puede editar desde la lista.

