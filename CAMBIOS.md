# JBiker Central · Ajustes de la auditoría

## Interfaz y operación

- Resumen operativo: órdenes activas, motos listas, citas y cartera. Las métricas llevan al módulo; «Listas para entrega» abre Órdenes con ese filtro.
- En pantallas pequeñas: accesos inferiores a Resumen, Órdenes y Recibir. El menú se abre solo desde los tres puntos de arriba y conserva todos los módulos disponibles y Cerrar sesión. No hay botón de instalación en escritorio ni en móvil; la caché de la app se conserva.
- Perfil: pestañas y secciones en el flujo normal de desplazamiento, sin superposición; Escape y navegación por teclado cierran o conservan el foco dentro del diálogo según corresponda.
- Repuestos: edición preserva ID y stock. Los ajustes de inventario permiten entradas/salidas con motivo y no dejan existencias negativas. Las eliminaciones de registros relacionados se bloquean para preservar el historial.
- Agenda: reprogramar e impedir la misma hora para una moto o mecánico; recepción toma la cita por ID y registra ambos cambios juntos. Es una validación de misma hora, no de intervalos con duración.
- Órdenes: búsqueda por número, placa o cliente; historial de estados reales, tablero con rechazos y cobro posterior a entrega. Una cotización iniciada desde una orden queda vinculada en el mismo guardado.
- Caja: filtro de fechas y tipo; tabla y CSV se derivan de los mismos movimientos. Las estimaciones históricas se distinguen del flujo filtrado. La fecha comercial usa Bogotá.

## Datos y despliegue

- El adaptador envía una sola instantánea activa por vez y compara la columna existente `app_state.updated_at` al actualizar. Una revisión distinta no se reemplaza. Un borrador de la misma cuenta y taller puede sobrevivir a recargar **la misma pestaña**; no depende de que el navegador restaure una pestaña cerrada. No hay conciliación automática.
- Cerrar sesión intenta sincronizar primero. Si hay conflicto, no descarta el borrador en silencio. Tras un conflicto, exportar una copia local desde Caja antes de cerrar la pestaña; comparar con la versión compartida en otra sesión autorizada antes de reconciliar manualmente.
- Restaurar exige un respaldo con las nueve colecciones, vista previa, copia previa y confirmación del alcance compartido. Solo puede hacerlo el administrador principal con sincronización disponible. No se usa una restauración para limpiar vínculos antiguos.
- No hay migración del esquema, cambios de políticas en Neon ni modificación de registros durante el despliegue. La condición de revisión protege a clientes actualizados; un cliente anterior que sigue abierto no aplica esa condición. Cerrar y volver a abrir las instancias antiguas antes de operar desde varios dispositivos.
- Pendientes para otro despliegue con ambiente de prueba: permisos reales por módulo en el servidor, separar fotos y firmas del estado compartido, y conciliación/mezcla de cambios concurrentes. No confundir las mejoras del cliente con aislamiento de datos en el servidor.

## Verificación local

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/smoke.cjs
```

Las pruebas usan el frontend con un servidor local y un doble de Neon. Bloquean tráfico externo; no requieren credenciales. Cubren 320, 390 y 1330 píxeles, Perfil, inventario, abonos, agenda/recepción, cotización desde orden, Caja/CSV, respaldos, salida inmediata, reintento y conflicto. No sustituyen las pruebas con un proyecto Neon de ensayo.
