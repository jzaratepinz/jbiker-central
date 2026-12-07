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
- Perfil rediseñado con foto editable desde el avatar; el administrador principal asigna permisos por sección y envía enlaces para cambiar la clave.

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
| `neon/admin-management.sql` | Funciones para consultar perfiles, autorizar cuentas, revocar accesos y guardar permisos por sección. |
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

La app requiere iniciar sesión con una cuenta autorizada por el administrador principal. Neon Auth y Data API están activados; RLS bl…11444 tokens truncated…ument.createElement("img");
      photo.src = image;
      photo.alt = "";
      avatar.append(photo);
    } else {
      avatar.textContent = String(profile.display_name || profile.email || "J").trim().charAt(0).toUpperCase();
    }

    const details = document.createElement("div");
    details.className = "admin-profile-details";
    const name = document.createElement("strong");
    name.textContent = profile.display_name || profile.email || "Administrador";
    const email = document.createElement("span");
    email.textContent = profile.email || "Correo no disponible";
    const role = document.createElement("span");
    role.className = "admin-profile-role";
    role.textContent = profile.role === "principal" ? "Administrador principal" : "Administrador";
    const permissions = normalizedAdminPermissions(profile.permissions);
    const access = document.createElement("span");
    const accessCount = PERMISSION_VIEWS.filter(([key]) => key !== "inicio" && permissions[key] === true).length;
    access.textContent = profile.role === "principal" ? "Acceso completo" : `${accessCount} secciones habilitadas`;
    details.append(name, email, role, access);
    card.append(avatar, details);

    if (profile.role !== "principal") {
      const actions = document.createElement("div");
      actions.className = "admin-profile-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "btn light admin-profile-edit";
      edit.textContent = "✎";
      edit.title = "Editar permisos y acceso";
      edit.setAttribute("aria-label", `Editar permisos de ${profile.display_name || profile.email || "este administrador"}`);
      edit.addEventListener("click", () => openAdminEditor(profile));
      actions.append(edit);
      card.append(actions);
    }
    adminProfiles.append(card);
  });
}

/** Sends the selected administrator a Neon Auth password recovery link. */
async function sendAdminPasswordReset(profile, button) {
  if (!isPrincipalAdmin || !profile.email) return;
  const label = profile.display_name || profile.email;
  if (!window.confirm(`Se enviará a ${profile.email} un enlace para que cambie su contraseña. ¿Continuar?`)) return;
  button.disabled = true;
  profileMessage.textContent = `Enviando enlace a ${profile.email}…`;
  profileMessage.dataset.error = "false";
  try {
    const { error } = await client.auth.requestPasswordReset({
      email: profile.email,
      redirectTo: `${window.location.origin}${window.location.pathname}`,
    });
    if (error) throw error;
    profileMessage.textContent = `Se envió el enlace de cambio de contraseña a ${label}.`;
  } catch (error) {
    profileMessage.textContent = error.message || "No se pudo enviar el enlace de contraseña.";
    profileMessage.dataset.error = "true";
  } finally {
    button.disabled = false;
  }
}

/** Revokes only the selected admin's JBiker access; their Neon Auth account remains intact. */
async function revokeAdminProfile(profile) {
  const label = profile.display_name || profile.email || "este perfil";
  if (!window.confirm(`¿Revocar el acceso de ${label} a JBiker? Su cuenta no se eliminará y se podrá autorizar de nuevo.`)) return;
  profileMessage.textContent = "Revocando acceso…";
  profileMessage.dataset.error = "false";
  try {
    const { data, error } = await client.rpc("jbiker_revoke_admin", { admin_user_id: profile.user_id });
    if (error) {
      if (/jbiker_revoke_admin|schema cache|function.*does not exist/i.test(error.message || "")) {
        throw new Error("Falta aplicar neon/admin-management.sql en Neon para activar la administración de perfiles.");
      }
      throw error;
    }
    if (data !== true) throw new Error("No se pudo confirmar el cambio de acceso.");
    profileMessage.textContent = `Se revocó el acceso de ${label}.`;
    editingAdminProfile = null;
    adminEditor.hidden = true;
    await loadAdminProfiles();
  } catch (error) {
    profileMessage.textContent = error.message || "No se pudo revocar el acceso.";
    profileMessage.dataset.error = "true";
  }
}

/** Saves the principal's per-section permissions for the selected administrator. */
adminPermissionsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isPrincipalAdmin || !editingAdminProfile) return;
  const button = document.getElementById("admin-permissions-save");
  const permissionMap = Object.fromEntries(PERMISSION_VIEWS.map(([key]) => [
    key,
    key === "inicio" || Boolean(adminPermissionsForm.querySelector(`[name="adminPermission"][value="${key}"]`)?.checked),
  ]));
  button.disabled = true;
  profileMessage.textContent = "Guardando permisos…";
  profileMessage.dataset.error = "false";
  try {
    const { data, error } = await client.rpc("jbiker_set_admin_permissions", {
      admin_user_id: editingAdminProfile.user_id,
      permission_map: permissionMap,
    });
    if (error) {
      if (/jbiker_set_admin_permissions|schema cache|function.*does not exist/i.test(error.message || "")) {
        throw new Error("Falta aplicar neon/admin-management.sql en Neon para guardar permisos por perfil.");
      }
      throw error;
    }
    if (data !== true) throw new Error("No se pudo confirmar la actualización de permisos.");
    editingAdminProfile.permissions = permissionMap;
    profileMessage.textContent = "Permisos guardados. Se aplicarán cuando el administrador vuelva a ingresar.";
    adminEditor.hidden = true;
    await loadAdminProfiles();
  } catch (error) {
    profileMessage.textContent = error.message || "No se pudieron guardar los permisos.";
    profileMessage.dataset.error = "true";
  } finally {
    button.disabled = false;
  }
});

document.getElementById("admin-editor-cancel").addEventListener("click", () => {
  editingAdminProfile = null;
  adminEditor.hidden = true;
});
adminPasswordReset.addEventListener("click", () => {
  if (editingAdminProfile) sendAdminPasswordReset(editingAdminProfile, adminPasswordReset);
});
document.getElementById("admin-editor-revoke").addEventListener("click", () => {
  if (editingAdminProfile) revokeAdminProfile(editingAdminProfile);
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.getElementById("profile-save");
  button.disabled = true;
  profileMessage.textContent = "Guardando perfil…";
  profileMessage.dataset.error = "false";
  try {
    const { error } = await client.auth.updateUser({
      name: document.getElementById("profile-name").value.trim(),
      image: profileImage,
    });
    if (error) throw error;
    const { data, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    currentUser = data?.user || currentUser;
    setProfile(currentUser);
    profileMessage.textContent = "Perfil actualizado en tu cuenta JBiker.";
  } catch (error) {
    profileMessage.textContent = error.message || "No se pudo guardar el perfil.";
    profileMessage.dataset.error = "true";
  } finally {
    button.disabled = false;
  }
});

adminForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const emailField = document.getElementById("admin-email");
  const button = document.getElementById("admin-add");
  button.disabled = true;
  profileMessage.textContent = "Verificando la cuenta…";
  profileMessage.dataset.error = "false";
  try {
    const { data, error } = await client.rpc("jbiker_add_admin", {
      admin_email: emailField.value.trim(),
    });
    if (error) {
      if (/jbiker_add_admin|schema cache|function.*does not exist/i.test(error.message || "")) {
        throw new Error("Para autorizar administradores, primero aplica neon/admin-management.sql en Neon.");
      }
      throw error;
    }
    if (data !== true) throw new Error("No se confirmó el alta. Verifica que la cuenta esté creada.");
    adminForm.reset();
    profileMessage.textContent = "Administrador autorizado. Ya puede iniciar sesión en JBiker.";
    await loadAdminProfiles();
  } catch (error) {
    profileMessage.textContent = error.message || "No se pudo autorizar esa cuenta.";
    profileMessage.dataset.error = "true";
  } finally {
    button.disabled = false;
  }
});

signoutButton.addEventListener("click", async () => {
  if (saveTimer) clearTimeout(saveTimer);
  await writeQueue;
  await client?.auth.signOut();
  showGate();
});

window.addEventListener("jbiker:data-changed", (event) => {
  if (!cloudReady || !currentUser) return;
  setCloudStatus("Sincronizando…", "pending");
  if (saveTimer) clearTimeout(saveTimer);
  const snapshot = JSON.parse(JSON.stringify(event.detail));
  saveTimer = setTimeout(() => queueSnapshot(snapshot), 500);
});

if (!createClient) {
  status("No se pudo cargar el servicio de inicio de sesión. Revisa la conexión a internet.", true);
} else if (!config.authUrl || !config.dataApiUrl) {
  status("La conexión con Neon aún no está configurada.", true);
} else {
  client = createClient({ auth: { url: config.authUrl }, dataApi: { url: config.dataApiUrl } });
  status("Ingresa con la cuenta autorizada del administrador JBiker.");
  client.auth.getSession().then(({ data, error }) => {
    if (error) throw error;
    if (data?.user) return enterSession(data.user);
  }).catch((error) => status(error.message || "No se pudo recuperar la sesión.", true));
}
