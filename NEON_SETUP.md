# Neon de JBiker

## Proyecto

- Proyecto: `JBiker` (`little-forest-40226663`)
- Plan: Free; región AWS US East 1 (N. Virginia)
- Rama: `production`; base: `neondb`
- Neon Auth y Neon Data API están activados.
- Origen confiable de Auth: `https://jzaratepinz.github.io`.
- La opción “Grant public schema access” quedó desactivada. El cliente no contiene contraseña PostgreSQL.

## Acceso de administrador

`app_admins` mantiene el rol `principal` para Jhon Zarate y el rol `admin` para cuentas que el principal autorice. La función `is_jbiker_admin()` controla quién puede leer o cambiar `app_state`; las demás tablas normalizadas tienen RLS habilitado y continúan sin políticas.

La cuenta principal de Jhon ya se creó y quedó autorizada. La migración `neon/admin-management.sql` permite que el principal autorice otras cuentas ya registradas en Neon Auth. Antes de aplicar esa migración, se debe confirmar explícitamente el acceso administrativo adicional. La persona nueva debe crear primero su cuenta; sin la autorización del principal no puede abrir ni consultar datos de JBiker.

La pantalla permite iniciar sesión o solicitar una cuenta. Las cuentas nuevas no obtienen acceso hasta que el principal las autoriza. RLS sigue bloqueando toda lectura y escritura de cuentas no autorizadas.

## Perfil y contraseñas

El nombre y la foto se guardan en el perfil de Neon Auth. La foto se reduce en el dispositivo a un JPEG cuadrado de hasta 320 px antes de subirla. El panel del perfil permite cambiar la contraseña con la contraseña actual y cerrar otras sesiones.

## URLs públicas del proyecto

- Auth URL: `https://ep-dawn-wind-bcxqgzwz.neonauth.c-16.us-east-1.aws.neon.tech/neondb/auth`
- Data API URL: `https://ep-dawn-wind-bcxqgzwz.apirest.c-16.us-east-1.aws.neon.tech/neondb/rest/v1`

Estas URLs son públicas; no son credenciales. Están en `neon-config.js` para la app estática de GitHub Pages.

## Datos existentes en el navegador

Después del primer inicio de sesión autorizado, si este navegador tiene datos JBiker guardados, la app solicita confirmación antes de copiarlos a Neon. No sube esos datos automáticamente.

## Tablas normalizadas

`neon/schema.sql` define talleres y miembros, motos, repuestos, cotizaciones, órdenes de trabajo, citas, gastos, compras, movimientos de inventario y plantillas de servicio. La primera integración sincroniza la aplicación mediante una instantánea JSON en `app_state`; las tablas normalizadas permanecen privadas hasta que una migración posterior las conecte con políticas RLS por taller.

---

Copyright © 2026 Jhon Zarate · Desarrollador principal. Todos los derechos reservados.
