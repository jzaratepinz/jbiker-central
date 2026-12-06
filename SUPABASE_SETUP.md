# Supabase para JBiker

JBiker usa actualmente almacenamiento local del navegador. `schema.sql` prepara una base separada para sincronización futura; todavía no activa ni conecta la app.

## Configuración cuando se cree el proyecto

1. Crear un proyecto Supabase dedicado a JBiker y habilitar autenticación por correo.
2. Ejecutar `supabase/schema.sql` una sola vez en el SQL Editor de ese proyecto.
3. Definir quiénes serán usuarios del taller (administrador, mecánico o caja) y cómo se invitarán.
4. Para conectar la web, configurar el Project URL y la clave `anon`/`publishable`. La clave `service_role` nunca debe incluirse en el navegador ni en GitHub.
5. Implementar el inicio de sesión, asociación de datos locales al taller y migración de respaldo JSON antes de activar sincronización multiusuario.
6. Revisar RLS con dos usuarios/talleres distintos y probar que ninguno pueda leer o modificar los datos del otro.

## Alcance y seguridad

El esquema usa `workshop_id` y políticas RLS para aislar registros por taller y denegar acceso anónimo. Incluye motos, repuestos, cotizaciones, órdenes, agenda, gastos, compras, movimientos de inventario y plantillas de servicio. La autorización por rol dentro de cada taller (por ejemplo, qué puede editar un mecánico) debe completarse en la aplicación antes de invitar más usuarios.

No se debe cargar información real de clientes hasta terminar autenticación, configuración RLS, migración y recuperación de cuenta.

---

Copyright © 2026 Jhon Zarate · Desarrollador principal. Todos los derechos reservados.
