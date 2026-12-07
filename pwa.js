/** JBiker Central — PWA cache only; installation is not prompted inside the app. */
// Do not surface a browser-initiated install promotion from our page.
window.addEventListener("beforeinstallprompt", event => event.preventDefault());
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}
