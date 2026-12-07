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
  if (event.target.closest("[data-view]")) closeSidebar();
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
