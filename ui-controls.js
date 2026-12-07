/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * ui-controls.js — application ui-controls module.
 */

const modalBackdrop = document.getElementById("bg");
const menuButton = document.getElementById("menu-toggle");
const sidebar = document.querySelector(".side");
const navigation = document.querySelector(".nav");

/** Closes the mobile navigation and keeps the menu button state in sync. */
function closeSidebar() {
  sidebar.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");
}

modalBackdrop.addEventListener("click", (event) => {
  if (event.target === event.currentTarget) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
    closeSidebar();
  }
});

menuButton.addEventListener("click", () => {
  const isOpen = sidebar.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});

navigation.addEventListener("click", (event) => {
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
  if (!sidebar.contains(event.target) && !menuButton.contains(event.target)) {
    closeSidebar();
  }
});
