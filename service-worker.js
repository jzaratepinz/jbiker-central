/**
 * JBiker Central — Copyright © 2026 Jhon Zarate.
 * Desarrollador principal: Jhon Zarate.
 * Keeps the app shell available offline and refreshes it on each version bump.
 */
const CACHE_NAME = "jbiker-central-shell-v52-qa2";
const SHELL = [
  "./",
  "./index.html",
  "./styles.css?v=5",
  "./jbiker-theme.css?v=15",
  "./app.js?v=10",
  "./quotes.js?v=5",
  "./moto-card.js?v=21",
  "./workflow.js?v=15",
  "./operations.js?v=9",
  "./neon-config.js?v=4",
  "./cloud-sync.js?v=18",
  "./pwa.js?v=3",
  "./ui-controls.js?v=7",
  "./manifest.webmanifest?v=1",
  "./icons/icon-192.png?v=1",
  "./icons/icon-512.png?v=1",
  "./icons/icon-maskable-512.png?v=1",
  "./icons/apple-touch-icon.png?v=1",
  "./icons/jbiker-logo.png?v=1",
  "./icons/jbiker-emblem.png?v=1",
];
const APP_ROOT=new URL("./",self.location.href);
const INDEX_URL=new URL("./index.html",APP_ROOT);
const SHELL_URLS=new Set(SHELL.map(path=>new URL(path,APP_ROOT).href));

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
            .filter(key=>key.startsWith("jbiker-central-shell-")&&key!==CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);

/** Keep the release HTML and its precached assets together when offline. */
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==APP_ROOT.origin)return;
  if(request.mode==="navigate"){
    if(url.pathname!==APP_ROOT.pathname&&url.pathname!==INDEX_URL.pathname)return;
    if(["token","code","access_token","error"].some(key=>url.searchParams.has(key)))return;
    const offline=async()=>(await (await caches.open(CACHE_NAME)).match(INDEX_URL.href))||Response.error();
    event.respondWith(fetch(request,{cache:"no-cache"}).then(response=>response.status>=500?offline():response,offline));
    return;
  }
  if(SHELL_URLS.has(url.href))event.respondWith(caches.open(CACHE_NAME).then(cache=>cache.match(request)).then(cached=>cached||fetch(request)));
});
