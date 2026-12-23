// Offline cache so the app opens without internet.
const CACHE = "bunkwise-v5";
const FILES = ["./", "index.html", "css/styles.css", "js/app.js", "js/calc.js", "js/store.js", "js/assistant.js", "js/account.js", "js/intro.js", "js/scan.js", "js/data/colleges.js", "js/data/curriculum.js", "assets/icon.svg", "manifest.webmanifest", "data/curricula/index.json"];

self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).pathname.startsWith("/api/")) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok && new URL(e.request.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
