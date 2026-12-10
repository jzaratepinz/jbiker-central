/** Neon Auth + Data API adapter for the JBiker workshop. */
const startupUrl = new URL(window.location.href);
let passwordResetToken = startupUrl.searchParams.get("token") || "";
const recoveryInvalid = startupUrl.searchParams.get("error")?.toUpperCase() === "INVALID_TOKEN";
if (startupUrl.searchParams.has("token") || recoveryInvalid) {
  startupUrl.searchParams.delete("token");
  if (recoveryInvalid) startupUrl.searchParams.delete("error");
  window.history.replaceState(window.history.state, "", startupUrl.href);
}
const config = window.JBIKER_NEON_CONFIG || {};
const gate = document.getElementById("auth-gate");
const shell = document.getElementById("app-shell");
const form = document.getElementById("auth-form");
const resetRequestForm = document.getElementById("reset-request-form");
const resetPasswordForm = document.getElementById("reset-password-form");
const statusText = document.getElementById("auth-status");
const submitButton = document.getElementById("auth-submit");
const forgotPasswordButton = document.getElementById("forgot-password");
const authModeToggle = document.getElementById("auth-mode-toggle");
const authActions = document.getElementById("auth-actions");
const signoutButton = document.getElementById("cloud-signout");
const cloudStatus = document.getElementById("cloud-status");
const accountLabel = document.getElementById("cloud-account");
const profileOpen = document.getElementById("profile-open");
const profilePanel = document.getElementById("profile-panel");
const profileForm = document.getElementById("profile-form");
const profileMessage = document.getElementById("profile-message");
const adminForm = document.getElementById("admin-form");
const adminProfiles = document.getElementById("admin-profiles");
const adminEditor = document.getElementById("admin-editor");
const adminPermissionsForm = document.getElementById("admin-permissions-form");
const adminPermissionsGrid = document.getElementById("admin-permissions-grid");
const profilePhotoInput = document.getElementById("profile-photo");
const adminPasswordReset = document.getElementById("admin-password-reset");
const profileAdminTab = document.getElementById("profile-admin-tab");
const profileTabs = [...document.querySelectorAll("[data-profile-tab]")];
const profileSections = [...document.querySelectorAll("[data-profile-section]")];

let client = null;
let currentUser = null;
let workspaceUserId = null;
let authMode = "signin";
let cloudReady = false;
let saveTimer = 0;
let workspaceRevision = "";
let pendingSnapshot = null;
let syncInFlight = null;
let syncConflict = false;
let exclusiveSync = false;
let retryDelay = 2000;
const activeDraftKey = () => currentUser?.id && workspaceUserId ? `jbiker:pending:v1:${workspaceUserId}:${currentUser.id}` : "";
function persistPending() {
  const key = activeDraftKey();
  if (!key) return;
  try {
    if (pendingSnapshot) sessionStorage.setItem(key, JSON.stringify({ revision: workspaceRevision, payload: pendingSnapshot }));
    else sessionStorage.removeItem(key);
  } catch { /* Draft still exists in the open tab. */ }
}
function readPending() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(activeDraftKey()) || "null");
    return draft && typeof draft.revision === "string" && draft.payload && typeof draft.payload === "object" && !Array.isArray(draft.payload) ? draft : null;
  } catch { return null; }
}
let profileImage = "";
let isPrincipalAdmin = false;
let editingAdminProfile = null;
const PERMISSION_VIEWS = [
  ["inicio", "Resumen"], ["motos", "Motos"], ["ordenes", "Órdenes"],
  ["tablero", "Tablero"], ["repuestos", "Repuestos"], ["cotizaciones", "Cotizaciones"],
  ["agenda", "Agenda"], ["historial", "Historial"], ["finanzas", "Caja"],
];
const ALL_VIEW_PERMISSIONS = Object.fromEntries(PERMISSION_VIEWS.map(([key]) => [key, true]));

function status(message, isError = false) {
  statusText.textContent = message;
  statusText.dataset.error = String(isError);
}

function setCloudStatus(message, state = "") {
  cloudStatus.textContent = message;
  cloudStatus.dataset.state = state;
}

function emptyData() {
  return {
    motos: [], partes: [], cotizaciones: [], ordenes: [], citas: [],
    gastos: [], compras: [], movimientosInventario: [], serviciosFrecuentes: [],
  };
}

function normalizeData(value) {
  const clean = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  for (const key of Object.keys(emptyData())) {
    if (!Array.isArray(clean[key])) clean[key] = [];
  }
  return clean;
}

function setProfile(user) {
  const name = user?.name || user?.email || "Administrador";
  const greetingName = name.trim().split(/\s+/)[0];
  document.getElementById("dashboard-greeting").textContent = `Hola, ${greetingName} 👋`;
  accountLabel.textContent = user?.email || "";
  document.getElementById("profile-name-short").textContent = name;
  document.getElementById("profile-summary-name").textContent = name;
  document.getElementById("profile-role").textContent = isPrincipalAdmin ? "Administrador principal" : "Administrador";
  document.getElementById("profile-name").value = user?.name || "";
  document.getElementById("profile-email").textContent = user?.email || "";
  document.getElementById("profile-email-value").textContent = user?.email || "";
  profileImage = isWorkshopRaster(user?.image) ? user.image : "";
  const avatar = document.getElementById("profile-avatar");
  const fallback = document.getElementById("profile-avatar-fallback");
  const preview = document.getElementById("profile-preview");
  const previewFallback = document.getElementById("profile-preview-fallback");
  for (const image of [avatar, preview]) {
    if (profileImage) {
      image.src = profileImage;
      image.hidden = false;
    } else {
      image.removeAttribute("src");
      image.hidden = true;
    }
  }
  fallback.hidden = Boolean(profileImage);
  previewFallback.hidden = Boolean(profileImage);
}

/** Applies the account's sidebar permissions and always keeps the summary available. */
function applyViewPermissions(permissions) {
  const normalized = normalizedAdminPermissions(permissions);
  window.JBIKER_PERMISSIONS = normalized;
  document.querySelectorAll(".nav [data-view]").forEach((button) => {
    button.hidden = normalized[button.dataset.view] !== true;
  });
  const activeView = document.querySelector(".view.active")?.id.replace("v-", "");
  if (activeView && normalized[activeView] !== true) window.go("inicio");
}

/** Selects a profile panel tab and loads its restricted admin list on demand. */
function activateProfileTab(tabName) {
  const selected = tabName === "admins" && !isPrincipalAdmin ? "account" : tabName;
  profileTabs.forEach((tab) => {
    const isSelected = tab.dataset.profileTab === selected;
    tab.classList.toggle("active", isSelected);
    tab.setAttribute("aria-selected", String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
  });
  profileSections.forEach((section) => {
    section.hidden = section.dataset.profileSection !== selected;
  });
  document.querySelector(".profile-card")?.scrollTo({ top: 0, behavior: "smooth" });
  if (selected === "admins") loadAdminProfiles();
}

function showApp(user) {
  currentUser = user;
  gate.hidden = true;
  shell.inert = false;
  shell.hidden = false;
  form.reset();
  profileOpen.hidden = false;
  signoutButton.hidden = false;
  setProfile(user);
  setCloudStatus("Sincronizado", "ready");
}

function showGate() {
  stopSyncTimer();
  pendingSnapshot = null;
  workspaceRevision = "";
  workspaceUserId = null;
  syncConflict = false;
  retryDelay = 2000;
  currentUser = null;
  isPrincipalAdmin = false;
  cloudReady = false;
  window.JBIKER_PERMISSIONS = null;
  document.querySelectorAll(".nav [data-view]").forEach((button) => { button.hidden = true; });
  shell.inert = true;
  shell.hidden = true;
  gate.hidden = false;
  profilePanel.hidden = true;
  profileAdminTab.hidden = true;
  activateProfileTab("account");
  profileOpen.hidden = true;
  signoutButton.hidden = true;
  editingAdminProfile = null;
  adminEditor.hidden = true;
  adminProfiles.replaceChildren();
  adminPermissionsGrid.replaceChildren();
  adminPermissionsForm.reset();
  adminForm.reset();
  profileForm.reset();
  profileMessage.textContent = "";
  setProfile(null);
  window.dispatchEvent(new CustomEvent("jbiker:session-ended"));
}

function publishData(value) {
  window.dispatchEvent(new CustomEvent("jbiker:cloud-loaded", { detail: normalizeData(value) }));
}

async function assertAdmin() {
  const { data, error } = await client.rpc("is_jbiker_admin");
  if (error) throw error;
  if (data !== true) {
    await client.auth.signOut();
    showGate();
    throw new Error("Esta cuenta no está autorizada. Solo puede ingresar el administrador JBiker.");
  }
}

/** Advances the version only if the workshop still has the version we loaded. */
async function writeSnapshot(payload, { initialize = false } = {}) {
  if (!client || !currentUser || !workspaceUserId) throw new Error("Inicia sesión para guardar en Neon.");
  const base = workspaceRevision;
  const last = Date.parse(base);
  if (!initialize && !Number.isFinite(last)) throw new Error("No se pudo comprobar la revisión del taller.");
  const updated_at = new Date(Math.max(Date.now(), Number.isFinite(last) ? last + 1 : 0)).toISOString();
  const table = client.from("app_state");
  const query = initialize
    ? table.insert({ user_id: workspaceUserId, payload, updated_at })
    : table.update({ payload, updated_at }).eq("user_id", workspaceUserId).eq("updated_at", base);
  const { data: rows, error } = await query.select("updated_at");
  if (error) throw new Error(error.message || "No se pudo guardar en Neon.");
  if (!Array.isArray(rows) || rows.length !== 1 || !rows[0]?.updated_at) {
    if (Array.isArray(rows) && rows.length === 0 && !initialize) {
      syncConflict = true;
      throw new Error("Los datos en la nube cambiaron. Descarga una copia antes de reconciliar los cambios.");
    }
    throw new Error("Neon no confirmó el guardado.");
  }
  workspaceRevision = rows[0].updated_at;
}
function stopSyncTimer() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = 0;
}
function scheduleSnapshot(delay = 500) {
  stopSyncTimer();
  if (!pendingSnapshot || syncConflict || exclusiveSync || navigator.onLine === false) return;
  saveTimer = setTimeout(() => {
    saveTimer = 0;
    flushSnapshots().catch(() => {});
  }, delay);
}
function flushSnapshots() {
  if (syncInFlight) return syncInFlight;
  if (syncConflict) return Promise.reject(new Error("Hay cambios en la nube que deben revisarse. Tu copia pendiente no se sobrescribió."));
  syncInFlight = (async () => {
    try {
      while (pendingSnapshot) {
        const snapshot = pendingSnapshot;
        await writeSnapshot(snapshot);
        if (pendingSnapshot === snapshot) pendingSnapshot = null;
        persistPending();
      }
      retryDelay = 2000;
      setCloudStatus("Sincronizado", "ready");
    } catch (error) {
      if (syncConflict) {
        setCloudStatus("Conflicto: conserva tu copia", "error");
        window.notify?.(error.message);
      } else {
        setCloudStatus("Pendiente de sincronizar", "error");
        scheduleSnapshot(retryDelay);
        retryDelay = Math.min(30000, retryDelay * 2);
      }
      throw error;
    }
  })().finally(() => { syncInFlight = null; });
  return syncInFlight;
}

async function loadUserData(user) {
  const { data, error } = await client
    .from("app_state")
    .select("payload,updated_at")
    .eq("user_id", workspaceUserId)
    .limit(1);
  if (error) throw error;
  const draft = readPending();
  if (draft) {
    pendingSnapshot = normalizeData(draft.payload);
    workspaceRevision = draft.revision;
    syncConflict = !data?.length || data[0].updated_at !== draft.revision;
    publishData(JSON.parse(JSON.stringify(pendingSnapshot)));
    cloudReady = true;
    showApp(user);
    setCloudStatus(syncConflict ? "Conflicto: conserva tu copia" : "Pendiente de sincronizar", syncConflict ? "error" : "pending");
    if (syncConflict) window.notify?.("Tu copia pendiente se conservó. Exporta un respaldo antes de reconciliar el conflicto.");
    else scheduleSnapshot(0);
    return;
  }
  if (data?.length) {
    workspaceRevision = data[0].updated_at;
    publishData(data[0].payload);
    cloudReady = true;
    showApp(user);
    return;
  }

  if (!isPrincipalAdmin) throw new Error("El administrador principal debe inicializar los datos del taller.");
  // Only a principal may explicitly migrate an old local copy to a brand-new workspace.
  const localText = localStorage.getItem("jbiker-central");
  if (localText) {
    let legacy;
    try { legacy = JSON.parse(localText); } catch { /* Preserve the original copy for recovery. */ }
    if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)
      || !["motos", "partes", "cotizaciones"].every((key) => Array.isArray(legacy[key]))) {
      throw new Error("No se pudo validar la copia anterior. Se conservó intacta; revísala antes de inicializar el taller.");
    }
    const shouldTransfer = window.confirm(
      "¿Sincronizar con Neon los datos guardados en este navegador: clientes y teléfonos, motos, cotizaciones, órdenes, notas y fotos, inventario, citas y caja? Se guardarán en el proyecto JBiker, vinculados a tu cuenta de administrador."
    );
    if (!shouldTransfer) {
      await client.auth.signOut();
      showGate();
      status("No se transfirieron datos. Puedes iniciar sesión cuando quieras.");
      return;
    }
    const localData = normalizeData(legacy);
    await writeSnapshot(localData, { initialize: true });
    try { if (localStorage.getItem("jbiker-central") === localText) localStorage.removeItem("jbiker-central"); }
    catch { /* The committed data remains in Neon. */ }
    publishData(localData);
    cloudReady = true;
    showApp(user);
    return;
  }

  const fresh = emptyData();
  await writeSnapshot(fresh, { initialize: true });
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
  if (!isPrincipalAdmin) {
    const { data, error } = await client.rpc("jbiker_get_my_permissions");
    if (error || !parseAdminPermissions(data)) {
      throw new Error("No se pudieron verificar los permisos de esta cuenta. Pide al administrador principal que revise la configuración.");
    }
    const explicit = parseAdminPermissions(data);
    // The legacy snapshot also includes data behind hidden menus. A partial
    // account must wait for the area API, rather than download the full payload.
    if (!PERMISSION_VIEWS.every(([key]) => Object.hasOwn(explicit, key) && explicit[key] === true)) {
      throw new Error("Esta cuenta tiene acceso limitado. Por seguridad, no puede abrir los datos completos del taller. El acceso por área aún no está disponible.");
    }
    permissions = explicit;
  }
  applyViewPermissions(permissions);
  const { data: ownerId, error: ownerError } = await client.rpc("jbiker_principal_id");
  if (ownerError) throw ownerError;
  if (typeof ownerId !== "string" || !ownerId) throw new Error("No se encontró el administrador principal del taller.");
  workspaceUserId = ownerId;
  await loadUserData(user);
}

async function closeFailedSession() {
  if (!currentUser || cloudReady) return;
  showGate();
  try { await client.auth.signOut(); } catch { /* The UI and workspace have already been cleared. */ }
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
    await closeFailedSession();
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

document.getElementById("reset-password-new-link").addEventListener("click",()=>{
  if(document.getElementById("reset-password-submit").disabled)return;
  passwordResetToken="";resetPasswordForm.reset();
  const url=new URL(window.location.href);url.searchParams.delete("token");url.searchParams.delete("error");
  window.history.replaceState({},document.title,url);
  setAuthMode("signin");forgotPasswordButton.click();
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
} else if (recoveryInvalid) {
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

document.getElementById("profile-photo-pick").addEventListener("click", () => {
  profilePhotoInput.value = "";
  profilePhotoInput.click();
});

/** Uses the browser's image decoder when createImageBitmap cannot open a selected photo. */
async function makeProfileThumbnail(file) {
  let source;
  try {
    try { source = await createImageBitmap(file); } catch {
      const imageData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = imageData;
      });
      source = image;
    }
    const width = source.naturalWidth || source.width, height = source.naturalHeight || source.height;
    if (!width || !height) throw new Error("La imagen no tiene dimensiones válidas.");
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 320 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally {
    source?.close?.();
  }
}
let selectingProfilePhoto = 0;
profilePhotoInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.type && !file.type.startsWith("image/")) {
    profileMessage.textContent = "Elige una imagen válida.";
    profileMessage.dataset.error = "true";
    return;
  }
  const request = ++selectingProfilePhoto;
  const owner = currentUser?.id;
  const saveButton = document.getElementById("profile-save");
  if (saveButton.dataset.saving === "true") return;
  saveButton.disabled = true;
  try {
    const preview = await makeProfileThumbnail(file);
    if (request !== selectingProfilePhoto || !owner || currentUser?.id !== owner) return;
    profileImage = preview;
    document.getElementById("profile-preview").src = preview;
    document.getElementById("profile-preview").hidden = false;
    document.getElementById("profile-preview-fallback").hidden = true;
    profileMessage.textContent = "Foto lista. Guarda el perfil para sincronizarla.";
    profileMessage.dataset.error = "false";
  } catch {
    if (request !== selectingProfilePhoto || currentUser?.id !== owner) return;
    profileMessage.textContent = "No se pudo abrir esa foto. Prueba con una imagen JPG o PNG.";
    profileMessage.dataset.error = "true";
  } finally {
    if (request === selectingProfilePhoto) saveButton.disabled = false;
  }
});

/** Reads the stored permission object, accepting JSON text from older API responses. */
function parseAdminPermissions(value) {
  let source = value;
  if (typeof source === "string") {
    try { source = JSON.parse(source); } catch { return null; }
  }
  return source && typeof source === "object" && !Array.isArray(source) ? source : null;
}

function normalizedAdminPermissions(value) {
  const source = parseAdminPermissions(value);
  return Object.fromEntries(PERMISSION_VIEWS.map(([key]) => [key,
    key === "inicio" || Boolean(source && Object.hasOwn(source, key) && source[key] === true),
  ]));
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

  const account = currentUser?.id;
  const { data, error } = await client.rpc("jbiker_list_admins");
  if (!isPrincipalAdmin || currentUser?.id !== account) return;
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
    if (isWorkshopRaster(image)) {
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
    access.textContent = profile.role === "principal" || accessCount === PERMISSION_VIEWS.length - 1
      ? "Acceso completo"
      : "Permisos parciales · respaldo no disponible";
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
  if (button.disabled) return;
  button.disabled = true;
  button.dataset.saving = "true";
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
    delete button.dataset.saving;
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
    profileMessage.textContent = "Cuenta registrada. Revisa sus permisos antes de habilitar el acceso al taller.";
    await loadAdminProfiles();
  } catch (error) {
    profileMessage.textContent = error.message || "No se pudo autorizar esa cuenta.";
    profileMessage.dataset.error = "true";
  } finally {
    button.disabled = false;
  }
});

function lockSyncUI(lock) {
  shell.inert = lock || shell.hidden;
  profilePanel.inert = lock;
  const dialog = document.getElementById("bg");
  if (dialog) dialog.inert = lock;
  signoutButton.disabled = lock;
}
signoutButton.addEventListener("click", async () => {
  if (exclusiveSync) return;
  exclusiveSync = true;
  lockSyncUI(true);
  stopSyncTimer();
  try {
    if (pendingSnapshot && !syncConflict) await flushSnapshots();
    if (pendingSnapshot) {
      const draft = readPending();
      if (!draft || draft.revision !== workspaceRevision || JSON.stringify(draft.payload) !== JSON.stringify(pendingSnapshot)) {
        throw new Error("Tus cambios siguen pendientes. Conserva esta pestaña abierta y descarga una copia antes de salir.");
      }
      if (!window.confirm("Hay cambios sin sincronizar. ¿Cerrar sesión conservando el borrador solo en esta pestaña? No cierres la pestaña hasta recuperar o descargar tus cambios.")) return;
    }
    const result = await client?.auth.signOut();
    if (result?.error) throw result.error;
    showGate();
  } catch (error) {
    window.notify?.(error.message || "No se pudo cerrar sesión sin perder cambios pendientes.");
  } finally {
    exclusiveSync = false;
    lockSyncUI(false);
    if (pendingSnapshot) scheduleSnapshot(retryDelay);
  }
});
window.JBIKER_STAGE_SNAPSHOT = (value) => {
  const key = activeDraftKey();
  if (!cloudReady || !key || exclusiveSync) throw new Error("No hay una sesión disponible para guardar.");
  const snapshot = JSON.parse(JSON.stringify(value));
  // Write the tab draft first; callers can roll back synchronously if storage is full.
  sessionStorage.setItem(key, JSON.stringify({ revision: workspaceRevision, payload: snapshot }));
  pendingSnapshot = snapshot;
  if (syncConflict) return;
  setCloudStatus(navigator.onLine === false ? "Sin conexión · cambios pendientes" : "Sincronizando…", "pending");
  scheduleSnapshot();
};
window.addEventListener("online", () => scheduleSnapshot(0));
window.addEventListener("offline", () => {
  stopSyncTimer();
  if (cloudReady && !syncConflict) setCloudStatus(pendingSnapshot ? "Sin conexión · cambios pendientes" : "Sin conexión", "pending");
});
window.addEventListener("beforeunload", (event) => {
  if (pendingSnapshot) { event.preventDefault(); event.returnValue = true; }
});
window.JBIKER_BACKUP_RESTORE_SUPPORTED = () => Boolean(cloudReady && currentUser && isPrincipalAdmin && !syncConflict && !exclusiveSync && workspaceRevision && navigator.onLine !== false);
window.JBIKER_RESTORE_SNAPSHOT = async (snapshot) => {
  if (!window.JBIKER_BACKUP_RESTORE_SUPPORTED()) throw new Error("La restauración requiere conexión y sesión principal sin conflictos.");
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) throw new Error("La copia no es válida.");
  const account = currentUser.id, workspace = workspaceUserId;
  const restored = JSON.parse(JSON.stringify(snapshot));
  exclusiveSync = true;
  lockSyncUI(true);
  stopSyncTimer();
  try {
    await flushSnapshots();
    if (currentUser?.id !== account || workspaceUserId !== workspace || pendingSnapshot) throw new Error("Hubo cambios de sesión o datos. Revisa y vuelve a intentarlo.");
    await writeSnapshot(restored);
    if (pendingSnapshot) {
      syncConflict = true;
      setCloudStatus("Restaurado; conserva los cambios locales", "error");
      throw new Error("Se restauró la nube, pero llegaron cambios locales durante la restauración. Exporta una copia antes de recargar.");
    }
    publishData(restored);
    setCloudStatus("Sincronizado", "ready");
  } catch (error) {
    if (syncConflict) setCloudStatus("Conflicto: revisa la versión de la nube", "error");
    throw error;
  } finally {
    exclusiveSync = false;
    lockSyncUI(false);
    if (pendingSnapshot) scheduleSnapshot(retryDelay);
  }
};

let createClient = null;
try {
  ({ createClient } = await import("https://esm.sh/@neon/neon-js@0.10.2?bundle"));
} catch {
  // Keep a clear connection error in the sign-in screen if the CDN is unavailable.
}

if (!createClient) {
  status("No se pudo cargar el servicio de inicio de sesión. Revisa la conexión a internet.", true);
} else if (!config.authUrl || !config.dataApiUrl) {
  status("La conexión con Neon aún no está configurada.", true);
} else {
  client = createClient({ auth: { url: config.authUrl }, dataApi: { url: config.dataApiUrl } });
  submitButton.disabled = false;
  document.getElementById("reset-password-submit").disabled = false;
  document.getElementById("reset-request-submit").disabled = false;
  // Do not replace a recovery form with a pre-existing active session.
  if(!passwordResetToken&&!recoveryInvalid){
    status("Ingresa con la cuenta autorizada del administrador JBiker.");
    client.auth.getSession().then(({data,error})=>{
      if(error)throw error;
      if(data?.user)return enterSession(data.user);
    }).catch(async error=>{
      await closeFailedSession();
      status(error.message||"No se pudo recuperar la sesión.",true);
    });
  }
}
