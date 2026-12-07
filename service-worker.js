/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * Keeps the app shell available offline and refreshes it on each version bump.
 */
const CACHE_NAME = "jbiker-central-shell-v40";
const SHELL = [
  "./",
  "./index.html",
  "./styles.css?v=5",
  "./jbiker-theme.css?v=10",
  "./app.js?v=4",
  "./quotes.js?v=2",
  "./moto-card.js?v=18",
  "./workflow.js?v=8",
  "./operations.js?v=5",
  "./neon-config.js?v=4",
  "./cloud-sync.js?v=12",
  "./pwa.js?v=1",
  "./ui-controls.js?v=4",
  "./manifest.webmanifest?v=1",
  "./icons/icon-192.png?v=1",
  "./icons/icon-512.png?v=1",
  "./icons/icon-maskable-512.png?v=1",
  "./icons/apple-touch-icon.png?v=1",
  "./icons/jbiker-logo.png?v=1",
  "./icons/jbiker-emblem.png?v=1",
];

/** Preloads the complete shell before the new worker takes control. */
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  ),
);

/** Removes superseded caches and lets the new worker control open clients. */
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);

/** Serves navigations network-first and local static assets cache-first. */
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== self.location.origin
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) =>
            cache.put("./index.html", copy),
          );
          return response;
        })
        .catch(() => caches.match("./index.html")),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request)),
  );
});
