/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * ui-controls.js — application ui-controls module.
 */

const modalBackdrop = document.getElementById("bg");
const menuButton = document.getElementById("menu-toggle");
const sidebar = document.querySelector(".side");
const navigation = document.querySelector(".nav");
const mobileMore = document.getElementById("mobile-more");
const workshopHeader = document.querySelector(".workshop-header");
function updateMobileMenuPosition() {
  if (!workshopHeader || !sidebar.classList.contains("open")) return;
  sidebar.style.setProperty("--workshop-menu-top", `${Math.max(8,Math.ceil(workshopHeader.getBoundingClientRect().bottom + 6))}px`);
}
window.addEventListener("resize", updateMobileMenuPosition);
const profileOverlay = document.getElementById("profile-panel");
const dialogStates = [
  { overlay: modalBackdrop, opened: () => modalBackdrop.classList.contains("open"), close: () => closeModal() },
  { overlay: profileOverlay, opened: () => !profileOverlay.hidden, close: () => { profileOverlay.hidden = true; } },
];
const focusable = overlay => [...overlay.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')].filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length && !el.closest("[inert]"));
for (const state of dialogStates) {
  new MutationObserver(() => {
    const open = state.opened();
    if (open && !state.active) {
      state.opener = document.activeElement;
      (focusable(state.overlay)[0] || state.overlay.querySelector('[role="dialog"]'))?.focus();
    } else if (!open && state.active && state.opener?.isConnected) state.opener.focus();
    state.active = open;
  }).observe(state.overlay, { attributes: true, attributeFilter: ["class", "hidden"] });
}

/** Closes the mobile navigation and keeps the menu button state in sync. */
function closeSidebar() {
  sidebar.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");
  mobileMore?.setAttribute("aria-expanded", "false");
}

modalBackdrop.addEventListener("click", (event) => {
  if (event.target === event.currentTarget) closeModal();
});

document.addEventListener("keydown", (event) => {
  const active = dialogStates.find(state => state.opened());
  if (event.key === "Escape") {
    if (active && !active.overlay.inert) { event.preventDefault(); active.close(); }
    else if (!active) closeSidebar();
  }
  if (event.key === "Tab" && active) {
    const items = focusable(active.overlay), first = items[0], last = items.at(-1);
    if (!first) { event.preventDefault(); return; }
    if (!items.includes(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
      event.preventDefault(); (event.shiftKey ? last : first).focus();
    }
  }
});

function toggleSidebar() {
  const open = sidebar.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
  mobileMore?.setAttribute("aria-expanded", String(open));
  if (open) { updateMobileMenuPosition(); focusable(sidebar)[0]?.focus({preventScroll:true}); }
}
menuButton.addEventListener("click", toggleSidebar);
mobileMore?.addEventListener("click", toggleSidebar);

navigation.addEventListener("click", (event) => {
  const action = event.target.closest("[data-mobile-action]");
  if (action) { closeSidebar(); menuButton.focus(); document.getElementById(action.dataset.mobileAction)?.click(); return; }
  const button = event.target.closest("[data-view]");
  if (!button) return;

  // Keep navigation usable if an older cached app.js is still loaded.
  if (typeof window.go === "function") {
    window.go(button.dataset.view);
  } else {
    const labels = { inicio: "Resumen", motos: "Motos", ordenes: "Órdenes", tablero: "Tablero", repuestos: "Repuestos", cotizaciones: "Cotizaciones", agenda: "Agenda", historial: "Historial", finanzas: "Finanzas" };
    if (labels[button.dataset.view]) {
      document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === `v-${button.dataset.view}`));
      document.querySelectorAll(".nav [data-view]").forEach((item) => item.classList.toggle("active", item.dataset.view === button.dataset.view));
      document.getElementById("crumb").textContent = labels[button.dataset.view];
    }
  }
  closeSidebar();
});

document.getElementById("home-logo").addEventListener("click", () => {
  go("inicio");
  closeSidebar();
});

document.addEventListener("click", (event) => {
  if (!sidebar.contains(event.target) && !menuButton.contains(event.target) && !mobileMore?.contains(event.target)) {
    closeSidebar();
  }
});
