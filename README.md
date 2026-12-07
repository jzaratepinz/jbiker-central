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
- Historial por moto y seguimiento post-entrega por WhatsApp. Desde **Motos → Ver historial** se abre la ficha de visitas de esa moto, con las órdenes más recientes primero. Cada nueva recepción conserva su orden independiente; consulta el historial sin cambiar el filtro de Motos.
- Resumen con órdenes activas y citas pendientes del día.
- Tablero de trabajo por etapa y filtro de órdenes.
- Caja con pagos, gastos, compras, movimientos de inventario y exportación CSV.
- Respaldo de datos en JSON para descargar e importar manualmente.
- Interfaz responsive e instalable como PWA en móviles y escritorio.
- Recuperación de contraseña del administrador por enlace enviado al correo y formulario seguro de nueva contraseña.
- Perfil con pestañas fijas, avatar editable y administración de perfiles: lápiz por cuenta para cambiar nombre, permisos de barra lateral, recuperación de contraseña y revocación.
- Correo de inicio visible en el editor de perfiles; el cambio de correo queda pendiente hasta que Neon Auth disponga de verificación desde la app.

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
| `neon/admin-management.sql` | Funciones para consultar perfiles, autorizar cuentas, editar nombres, revocar accesos y guardar permisos por sección. |
| `cloud-sync.js` | Inicio de sesión y sincronización local con Neon Data API. |
| `neon-config.js` | URL pública de Neon; no contiene secretos de PostgreSQL. |
| `NEON_SETUP.md` | Estado y pasos de configuración segura de Neon. |
| `supabase/schema.sql` | Esquema legado para la alternativa Supabase. |
| `icons/` | Iconos para navegador, pantalla de inicio y modo adaptable. |

Los módulos de navegador se cargan al final de `index.html`. Los módulos clásicos comparten el modelo `data` y utilidades (`save`, `render`, `go`, `notify`, `closeModal`, `escapeHtml`, `cash`); `cloud-sync.js` es módulo ES para cargar Neon Auth.

La guía [CODE_GUIDE.md](./CODE_GUIDE.md) cataloga los selectores CSS, botones, formularios, atributos `data-*`, funciones y flujo de carga. Cada archivo de código empieza con el crédito del desarrollador; la aplicación, el acceso, los PDFs y la documentación también lo muestran.

## Flujo sugerido

1. Agenda una cita o registra directamente la re…7317 tokens truncated…a, error } = await client.rpc("is_jbiker_admin");
  if (error) throw error;
  if (data !== true) {
    await client.auth.signOut();
    showGate();
    throw new Error("Esta cuenta no está autorizada. Solo puede ingresar el administrador JBiker.");
  }
}

async function upsertSnapshot(payload) {
  if (!client || !currentUser) throw new Error("Inicia sesión para guardar en Neon.");
  const { error } = await client.from("app_state").upsert({
    user_id: workspaceUserId,
    payload,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw error;
  setCloudStatus("Sincronizado", "ready");
}

function queueSnapshot(payload) {
  writeQueue = writeQueue.then(() => upsertSnapshot(payload)).catch((error) => {
    console.error("Neon sync failed", error);
    setCloudStatus("Pendiente: se conserva una copia local", "error");
  });
  return writeQueue;
}

async function loadUserData(user) {
  const { data, error } = await client
    .from("app_state")
    .select("payload")
    .eq("user_id", workspaceUserId)
    .limit(1);
  if (error) throw error;
  if (data?.length) {
    publishData(data[0].payload);
    cloudReady = true;
    showApp(user);
    return;
  }

  const localText = localStorage.getItem("jbiker-central");
  if (localText) {
    const shouldTransfer = window.confirm(
      "¿Sincronizar con Neon los datos guardados en este navegador: clientes y teléfonos, motos, cotizaciones, órdenes, notas y fotos, inventario, citas y caja? Se guardarán en el proyecto JBiker, vinculados a tu cuenta de administrador."
    );
    if (!shouldTransfer) {
      await client.auth.signOut();
      showGate();
      status("No se transfirieron datos. Puedes iniciar sesión cuando quieras.");
      return;
    }
    const localData = normalizeData(JSON.parse(localText));
    await upsertSnapshot(localData);
    publishData(localData);
    cloudReady = true;
    showApp(user);
    return;
  }

  const fresh = emptyData();
  await upsertSnapshot(fresh);
  publishData(fresh);
  cloudReady = true;
  showApp(user);
}

async function enterSession(user) {
  if (!user) throw new Error("No se encontró una sesión activa.");
  currentUser = user;
  setCloudStatus("Verificando administrador…", "pending");
  await assertAdmin();
  const { data: isPrincipal, error: principalError } = await client.rpc("is_jbiker_principal");
  if (principalError) throw principalError;
  isPrincipalAdmin = isPrincipal === true;
  profileAdminTab.hidden = !isPrincipalAdmin;
  activateProfileTab("account");
  let permissions = ALL_VIEW_PERMISSIONS;
  let needsPermissionsMigration = false;
  if (!isPrincipalAdmin) {
    const result = await client.rpc("jbiker_get_my_permissions");
    if (result.error) {
      if (/jbiker_get_my_permissions|schema cache|function.*does not exist/i.test(result.error.message || "")) {
        needsPermissionsMigration = true;
      } else {
        throw result.error;
      }
    } else {
      permissions = result.data;
    }
  }
  applyViewPermissions(permissions);
  const { data: ownerId, error: ownerError } = await client.rpc("jbiker_principal_id");
  if (ownerError) throw ownerError;
  if (typeof ownerId !== "string" || !ownerId) throw new Error("No se encontró el administrador principal del taller.");
  workspaceUserId = ownerId;
  await loadUserData(user);
  if (needsPermissionsMigration) {
    setCloudStatus("Permisos pendientes de configurar", "error");
    window.notify?.("Aplica neon/admin-management.sql para activar los permisos por administrador.");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!client) {
    status("La conexión segura con Neon aún no está configurada.", true);
    return;
  }
  const formData = new FormData(form);
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  submitButton.disabled = true;
  status("Iniciando sesión…");
  try {
    if (authMode === "signup") {
      const result = await client.auth.signUp.email({
        name: String(formData.get("name") || "").trim(),
        email,
        password,
        callbackURL: window.location.href,
      });
      if (result.error) throw new Error(result.error.message || "No fue posible crear la cuenta.");
      await client.auth.signOut();
      form.reset();
      setAuthMode("signin");
      status("Cuenta creada. El administrador principal debe autorizarla antes de que pueda acceder a JBiker.");
      return;
    }
    const result = await client.auth.signIn.email({ email, password });
    if (result.error) throw new Error(result.error.message || "No fue posible iniciar sesión.");
    const session = await client.auth.getSession();
    if (session.error) throw new Error(session.error.message);
    await enterSession(session.data?.user || result.data?.user);
  } catch (error) {
    status(error.message || "No fue posible conectar con Neon.", true);
  } finally {
    submitButton.disabled = false;
  }
});

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";
  resetRequestForm.hidden = true;
  resetPasswordForm.hidden = true;
  form.hidden = false;
  authActions.hidden = false;
  forgotPasswordButton.hidden = signup;
  const nameField = document.getElementById("auth-name-field");
  nameField.hidden = !signup;
  nameField.querySelector("input").required = signup;
  document.getElementById("auth-title").textContent = signup ? "Solicitar cuenta" : "Acceso del administrador";
  document.getElementById("auth-description").textContent = signup
    ? "Crea una cuenta; el administrador principal debe autorizarla para usar la app."
    : "Inicia sesión para administrar el taller desde tus dispositivos.";
  submitButton.textContent = signup ? "Crear cuenta" : "Iniciar sesión";
  document.getElementById("auth-mode-toggle").textContent = signup ? "Volver a iniciar sesión" : "Solicitar una cuenta";
  form.elements.password.autocomplete = signup ? "new-password" : "current-password";
  status(signup ? "Solo el administrador principal puede autorizar cuentas nuevas." : "Ingresa con la cuenta autorizada del administrador JBiker.");
}

authModeToggle.addEventListener("click", () => {
  setAuthMode(authMode === "signin" ? "signup" : "signin");
});

/** Shows the recovery email form without exposing whether an account exists. */
forgotPasswordButton.addEventListener("click", () => {
  if (authMode !== "signin") return;
  form.hidden = true;
  resetPasswordForm.hidden = true;
  resetRequestForm.hidden = false;
  authActions.hidden = true;
  document.getElementById("auth-title").textContent = "Recuperar contraseña";
  document.getElementById("auth-description").textContent = "Te enviaremos un enlace para crear una contraseña nueva.";
  resetRequestForm.elements.email.value = String(form.elements.email.value || "").trim();
  status("Usa el correo de la cuenta administradora.");
  resetRequestForm.elements.email.focus();
});

document.getElementById("auth-back-to-signin").addEventListener("click", () => {
  setAuthMode("signin");
});

resetRequestForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!client) {
    status("La conexión segura con Neon aún no está configurada.", true);
    return;
  }
  const email = String(new FormData(resetRequestForm).get("email") || "").trim();
  const button = document.getElementById("reset-request-submit");
  button.disabled = true;
  status("Solicitando el enlace de recuperación…");
  try {
    const { error } = await client.auth.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}${window.location.pathname}`,
    });
    if (error) throw error;
    form.elements.email.value = email;
    resetRequestForm.hidden = true;
    form.hidden = false;
    authActions.hidden = false;
    document.getElementById("auth-title").textContent = "Revisa tu correo";
    document.getElementById("auth-description").textContent = "Si el correo corresponde a una cuenta, Neon enviará un enlace para restablecer la contraseña.";
    forgotPasswordButton.hidden = false;
    authModeToggle.hidden = false;
    status("Revisa la bandeja de entrada y el correo no deseado. El enlace abrirá JBiker para definir tu contraseña.");
  } catch (error) {
    status("No se pudo solicitar el enlace. Verifica que Neon Auth tenga habilitado el envío de correos de recuperación.", true);
  } finally {
    button.disabled = false;
  }
});

resetPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!client) {
    status("La conexión segura con Neon aún no está configurada.", true);
    return;
  }
  const values = new FormData(resetPasswordForm);
  const newPassword = String(values.get("newPassword") || "");
  if (newPassword !== String(values.get("confirmPassword") || "")) {
    status("La confirmación no coincide con la nueva contraseña.", true);
    return;
  }
  if (!passwordResetToken) {
    status("El enlace no es válido o ya venció. Solicita uno nuevo.", true);
    return;
  }
  const button = document.getElementById("reset-password-submit");
  button.disabled = true;
  status("Actualizando contraseña…");
  try {
    const { error } = await client.auth.resetPassword({ newPassword, token: passwordResetToken });
    if (error) throw error;
    passwordResetToken = "";
    window.history.replaceState({}, document.title, window.location.pathname);
    resetPasswordForm.reset();
    resetPasswordForm.hidden = true;
    setAuthMode("signin");
    document.getElementById("auth-title").textContent = "Contraseña actualizada";
    document.getElementById("auth-description").textContent = "Inicia sesión con tu nueva contraseña.";
    status("Contraseña guardada. Ya puedes volver a iniciar sesión.");
  } catch (error) {
    status("No se pudo actualizar la contraseña. El enlace puede haber vencido; solicita otro.", true);
  } finally {
    button.disabled = false;
  }
});

if (passwordResetToken) {
  form.hidden = true;
  resetRequestForm.hidden = true;
  resetPasswordForm.hidden = false;
  authActions.hidden = true;
  document.getElementById("auth-title").textContent = "Define tu contraseña";
  document.getElementById("auth-description").textContent = "Crea una contraseña nueva para tu cuenta administradora.";
  status("La contraseña debe tener al menos 8 caracteres.");
} else if (new URLSearchParams(window.location.search).get("error")?.toUpperCase() === "INVALID_TOKEN") {
  status("El enlace de recuperación venció o no es válido. Solicita uno nuevo.", true);
}

profileOpen.addEventListener("click", () => {
  profilePanel.hidden = false;
  activateProfileTab("account");
});

profileTabs.forEach((tab) => {
  tab.addEventListener("click", () => activateProfileTab(tab.dataset.profileTab));
  tab.addEventListener("keydown", (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const available = profileTabs.filter((item) => !item.hidden);
    const position = available.indexOf(tab);
    const offset = event.key === "ArrowRight" ? 1 : -1;
    const next = available[(position + offset + available.length) % available.length];
    next.focus();
    activateProfileTab(next.dataset.profileTab);
  });
});

document.getElementById("profile-close").addEventListener("click", () => { profilePanel.hidden = true; });
profilePanel.addEventListener("click", (event) => {
  if (event.target === profilePanel) profilePanel.hidden = true;
});

document.getElementById("profile-photo-pick").addEventListener("click", () => profilePhotoInput.click());

profilePhotoInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    profileMessage.textContent = "Elige una imagen válida.";
    profileMessage.dataset.error = "true";
    return;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    profileImage = canvas.toDataURL("image/jpeg", 0.78);
    document.getElementById("profile-preview").src = profileImage;
    document.getElementById("profile-preview").hidden = false;
    document.getElementById("profile-preview-fallback").hidden = true;
    profileMessage.textContent = "Foto lista. Guarda el perfil para sincronizarla.";
    profileMessage.dataset.error = "false";
  } catch {
    profileMessage.textContent = "No se pudo leer esa imagen.";
    profileMessage.dataset.error = "true";
  }
});

/** Reads the stored permission object, accepting JSON text from older API responses. */
function normalizedAdminPermissions(value) {
  let source = value;
  if (typeof source === "string") {
    try { source = JSON.parse(source); } catch { source = {}; }
  }
  return { ...ALL_VIEW_PERMISSIONS, ...(source && typeof source === "object" ? source : {}), inicio: true };
}

/** Opens the selected profile editor, keeping email changes restricted to the signed-in account. */
function openAdminEditor(profile) {
  if (!isPrincipalAdmin) return;
  editingAdminProfile = profile;
  const isPrincipal = profile.role === "principal";
  const isSelf = isPrincipal || String(profile.user_id) === String(currentUser?.id);
  const label = profile.display_name || profile.email || "este administrador";
  document.getElementById("admin-editor-title").textContent = `Editar a ${label}`;
  document.getElementById("admin-editor-note").textContent = isPrincipal
    ? "Puedes actualizar el nombre o enviar el enlace para renovar tu contraseña."
    : "Actualiza el nombre, los permisos de menú o envía un enlace para renovar la contraseña.";
  document.getElementById("admin-profile-name").value = profile.display_name || "";
  const emailField = document.getElementById("admin-profile-email");
  emailField.value = profile.email || "";
  emailField.readOnly = true;
  document.getElementById("admin-email-help").textContent = "El correo de acceso no se modifica desde este panel; Neon requiere un flujo de verificación. La persona puede actualizar el nombre, recuperar su contraseña y, si es administradora secundaria, recibir permisos por sección.";
  document.getElementById("admin-permissions-fieldset").hidden = isPrincipal;
  document.getElementById("principal-access-note").hidden = !isPrincipal;
  document.getElementById("admin-editor-revoke").hidden = isPrincipal;
  document.getElementById("admin-password-reset").textContent = isSelf ? "Actualizar mi contraseña por correo" : "Enviar enlace para actualizar contraseña";
  document.getElementById("admin-profile-name").setAttribute("autocomplete", isSelf ? "name" : "off");
  emailField.setAttribute("autocomplete", "off");
  const permissions = normalizedAdminPermissions(profile.permissions);
  adminPermissionsGrid.replaceChildren();
  if (!isPrincipal) PERMISSION_VIEWS.forEach(([key, label]) => {
    const item = document.createElement("label");
    item.className = "permission-item";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "adminPermission";
    input.value = key;
    input.checked = permissions[key] === true;
    input.disabled = key === "inicio";
    const text = document.createElement("span");
    text.textContent = label;
    item.append(input, text);
    adminPermissionsGrid.append(item);
  });
  adminEditor.hidden = false;
  adminEditor.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/** Loads account profiles visible to the principal and builds the list without HTML injection. */
async function loadAdminProfiles() {
  if (!isPrincipalAdmin || !adminProfiles) return;
  adminProfiles.replaceChildren();
  const loading = document.createElement("p");
  loading.className = "profile-note";
  loading.textContent = "Cargando perfiles…";
  adminProfiles.append(loading);

  const { data, error } = await client.rpc("jbiker_list_admins");
  if (error) {
    adminProfiles.replaceChildren();
    const message = document.createElement("p");
    message.className = "profile-note profile-error";
    message.textContent = /jbiker_list_admins|schema cache|function.*does not exist/i.test(error.message || "")
      ? "Falta aplicar neon/admin-management.sql en Neon para activar la administración de perfiles."
      : error.message || "No se pudieron cargar los perfiles.";
    adminProfiles.append(message);
    return;
  }

  if (!Array.isArray(data) || data.length === 0) {
    const empty = document.createElement("p");
    empty.className = "profile-note";
    empty.textContent = "No hay perfiles administradores registrados.";
    adminProfiles.append(empty);
    return;
  }

  data.forEach((profile) => {
    const card = document.createElement("article");
    card.className = "admin-profile-card";
    const avatar = document.createElement("div");
    avatar.className = "admin-profile-avatar";
    const image = String(profile.profile_image || "");
    if (/^data:image\/(?:jpeg|png|webp);base64,/i.test(image) || /^https:\/\//i.test(image)) {
      const photo = document.createElement("img");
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

    const actions = document.createElement("div");
    actions.className = "admin-profile-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "btn light admin-profile-edit";
    edit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>';
    edit.title = "Editar nombre, correo propio, contraseña y permisos";
    edit.setAttribute("aria-label", `Editar perfil de ${profile.display_name || profile.email || "este administrador"}`);
    edit.addEventListener("click", () => openAdminEditor(profile));
    actions.append(edit);
    card.append(actions);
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
  const displayName = document.getElementById("admin-profile-name").value.trim();
  if (!displayName) {
    document.getElementById("admin-profile-name").focus();
    return;
  }
  const isSelf = String(editingAdminProfile.user_id) === String(currentUser?.id);
  const isPrincipal = editingAdminProfile.role === "principal";
  const permissionMap = Object.fromEntries(PERMISSION_VIEWS.map(([key]) => [
    key,
    key === "inicio" || Boolean(adminPermissionsForm.querySelector(`[name="adminPermission"][value="${key}"]`)?.checked),
  ]));
  button.disabled = true;
  profileMessage.textContent = "Guardando permisos…";
  profileMessage.dataset.error = "false";
  try {
    if (isSelf) {
      const { data, error } = await client.auth.updateUser({ name: displayName });
      if (error) throw error;
      currentUser = data?.user || { ...currentUser, name: displayName };
      setProfile(currentUser);
      editingAdminProfile.display_name = displayName;
      profileMessage.textContent = "Nombre del administrador principal actualizado.";
    } else {
      const { data, error } = await client.rpc("jbiker_update_admin_profile", {
        admin_user_id: editingAdminProfile.user_id,
        display_name: displayName,
        permission_map: permissionMap,
      });
      if (error) {
        if (/jbiker_update_admin_profile|schema cache|function.*does not exist/i.test(error.message || "")) {
          throw new Error("Aplica neon/admin-management.sql en Neon para guardar los datos y permisos del perfil.");
        }
        throw error;
      }
      if (data !== true) throw new Error("No se pudo confirmar la actualización del perfil.");
      editingAdminProfile.display_name = displayName;
      editingAdminProfile.permissions = permissionMap;
      profileMessage.textContent = "Cambios guardados. Los permisos se aplicarán cuando el administrador vuelva a ingresar.";
    }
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
  if (editingAdminProfile && editingAdminProfile.role !== "principal") revokeAdminProfile(editingAdminProfile);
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

### v48: flujo guiado por orden de trabajo

- **Registrar moto** crea la ficha. **Recibir moto** abre una OT e incluye acceso directo para registrar una placa nueva y regresar con esa moto seleccionada, sin abrir la orden hasta terminar la inspección.
- La recepción exige elegir un estado de revisión para cada punto. Detecta una OT abierta de la moto y permite regresar a ella. Una cotización independiente aprobada se vincula a la visita abierta elegible, o requiere pasar por recepción si no hay visita.
- El diagnóstico de ingreso guarda el trabajo propuesto por separado. En reparación, se registra el trabajo realizado; el siguiente paso es verificarlo antes de entregar.
- La aprobación registra fecha, medio, versión y total. Un adicional pendiente pausa la orden y bloquea entrega; si se rechaza, se conserva lo aprobado. Aceptar un adicional después de que la moto estaba lista requiere volver a verificar.
- La devolución sin reparación cierra la visita con motivo y constancia sin registrar cobro. El saldo por cobrar no suma cotizaciones pendientes o rechazadas. El cierre guarda el total aprobado con el que se entregó.

### v49: evidencia del trabajo adicional

- Cuando se aprueba una revisión con nuevos conceptos, la orden guarda un registro de trabajo por esa versión. El texto y el historial del trabajo original no se sustituyen.
- **Registrar trabajo adicional** aparece como siguiente paso de la reparación cuando falta dicho registro. Está bloqueado dejar la moto lista o entregarla hasta guardar lo realizado en todos los adicionales aprobados, y después se vuelve a verificar.
- Una revisión rechazada no crea un trabajo pendiente. Los registros previos se conservan y no se migran automáticamente.

### v50: ajustes de QA integral

- La recuperación de contraseña conserva su formulario aunque hubiera una sesión previa. Desde el formulario se puede pedir otro enlace sin conservar el token anterior.
- El service worker actualiza solo sus propias cachés y mantiene el HTML de su misma versión como respaldo sin red. No borra las cachés de otras aplicaciones en el mismo dominio.
- Reintentos de OCR y PDF disponibles tras fallos temporales; el PDF indica el estado de la cotización. WhatsApp conserva códigos de país explícitos y abrir el enlace no equivale a registrar un envío.
- Agenda revalida reactivaciones y conserva citas ligadas a órdenes. Historial y movimientos usan la fecha de Bogotá; no se presenta un kilometraje inválido.
- Se validan placas y teléfonos en fichas nuevas/editadas. Cuando hay devolución sin reparación, los adicionales pendientes quedan en el historial de rechazo, fuera del total visible y sin cargo.
