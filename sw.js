const CACHE_NAME = "masroof-pwa-v51-network-sync";
const BASE_PATH = new URL("./", self.location.href).pathname;
const ROOT_FILES = new Set([
  BASE_PATH,
  BASE_PATH + "index.html",
  BASE_PATH + "404.html",
  BASE_PATH + "manifest.webmanifest",
  BASE_PATH + "masroof-icon-192.png",
  BASE_PATH + "masroof-icon-512.png",
  BASE_PATH + "masroof-logo.svg"
]);

function isMasroofPath(pathname) {
  return ROOT_FILES.has(pathname) || pathname.startsWith(BASE_PATH + "assets/");
}

function isCodeOrConfig(pathname, mode) {
  return (
    mode === "navigate" ||
    pathname === BASE_PATH ||
    pathname.endsWith(".html") ||
    pathname.endsWith(".css") ||
    pathname.endsWith(".js") ||
    pathname.endsWith(".json") ||
    pathname.endsWith(".webmanifest")
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all([
        fetch(BASE_PATH, { cache: "reload" }).then((r) => (r.ok ? cache.put(BASE_PATH, r) : undefined)),
        fetch(BASE_PATH + "assets/egypt_merchants.json?v=brands-20261220-5", { cache: "reload" }).then((r) =>
          r.ok ? cache.put(BASE_PATH + "assets/egypt_merchants.json?v=brands-20261220-5", r) : undefined
        )
      ]).catch(() => undefined)
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== CACHE_NAME + "-fonts")
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method === "GET" && (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com")) {
    event.respondWith(
      caches.open(CACHE_NAME + "-fonts").then((cache) =>
        cache.match(request).then((cached) => {
          const network = fetch(request)
            .then((r) => {
              if (r.ok) void cache.put(request, r.clone());
              return r;
            })
            .catch(() => cached);
          return cached || network;
        })
      )
    );
    return;
  }

  if (request.method !== "GET" || url.origin !== self.location.origin || !isMasroofPath(url.pathname)) return;

  if (isCodeOrConfig(url.pathname, request.mode)) {
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match(url.pathname) || (request.mode === "navigate" ? caches.match(BASE_PATH) : undefined))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
