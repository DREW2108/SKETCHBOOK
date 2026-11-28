const CACHE_NAME = "sketchbook-offline-v1.1.0";

const APP_ASSETS = [
    "./",
    "./index.html",
    "./manifest.webmanifest",
    "./css/fonts.css",
    "./css/style.css",
    "./js/app.js",
    "./vendor/lucide.min.js",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/icon-maskable-512.png",
    "./icons/apple-touch-icon.png",
    "./icons/favicon-32.png",
    "./fonts/cormorant-garamond-latin-400-normal.woff2",
    "./fonts/cormorant-garamond-latin-500-normal.woff2",
    "./fonts/cormorant-garamond-latin-600-normal.woff2",
    "./fonts/cormorant-garamond-latin-ext-400-normal.woff2",
    "./fonts/cormorant-garamond-latin-ext-500-normal.woff2",
    "./fonts/cormorant-garamond-latin-ext-600-normal.woff2",
    "./fonts/dm-sans-latin-400-normal.woff2",
    "./fonts/dm-sans-latin-500-normal.woff2",
    "./fonts/dm-sans-latin-600-normal.woff2",
    "./fonts/dm-sans-latin-700-normal.woff2",
    "./fonts/dm-sans-latin-ext-400-normal.woff2",
    "./fonts/dm-sans-latin-ext-500-normal.woff2",
    "./fonts/dm-sans-latin-ext-600-normal.woff2",
    "./fonts/dm-sans-latin-ext-700-normal.woff2"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE_NAME)
                        .map((key) => caches.delete(key))
                )
            )
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }

            return fetch(event.request)
                .then((networkResponse) => {
                    if (
                        !networkResponse ||
                        networkResponse.status !== 200 ||
                        networkResponse.type !== "basic"
                    ) {
                        return networkResponse;
                    }

                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseToCache);
                    });
                    return networkResponse;
                })
                .catch(() => {
                    if (event.request.mode === "navigate") {
                        return caches.match("./index.html");
                    }
                    return Response.error();
                });
        })
    );
});
