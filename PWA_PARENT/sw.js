const CACHE = "elimu-parent-pwa-20261213-push-prompt-v7";
const CORE = ["./", "./index.html", "./styles.css?v=20261213-rich-push-1", "./config.js?v=20261209-parent-photo-1", "../shared-config.js?v=20261211-shared-1", "./sync-schedule.js?v=20261209-refresh-1", "./portal-config.js?v=20261209-refresh-1", "./api.js?v=20261209-refresh-1", "./storage.js?v=20261209-refresh-1", "./app.js?v=20261213-push-prompt-3", "./motion.js?v=20261209-refresh-1", "./motion.css?v=20261209-refresh-1", "./torch-enhancement.js?v=20261212-ui-3", "./auto-sync.js?v=20261213-auto-sync-1", "./manifest.webmanifest", "../assets/school-logo.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(CORE.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) { data = { body: event.data ? event.data.text() : "" }; }
  const title = data.title || "Nouveau communiqué";
  const options = { body: data.body || "Un nouveau communiqué est disponible.", tag: data.tag || "elimu-communique", icon: "../assets/school-logo.png", badge: "../assets/school-logo.png", data: { url: data.url || "./#home" } };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "./#home", self.location.origin).href;
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const existing = list.find((client) => "focus" in client);
    if (existing) { existing.navigate(url); return existing.focus(); }
    return clients.openWindow(url);
  }));
});

// Réseau d'abord (données et code toujours à jour), cache en secours.
// Les appels Supabase (autre origine) ne passent jamais par le cache.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
