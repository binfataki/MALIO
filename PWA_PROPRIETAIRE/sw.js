const CACHE = "elimu-owner-pwa-20261213-push-v8";
const CORE = ["./", "./index.html", "./styles.css?v=20261211-pro-2", "./app.js?v=20261213-push-prompt-4", "./config.js?v=20261211-pro-3", "../shared-config.js?v=20261211-shared-1", "./motion.css?v=20261102-pro-1", "./motion.js?v=20261102-pro-1", "./manifest.webmanifest", "../assets/school-logo.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(CORE.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("push", (e) => {
  const data = e.data ? e.data.json() : {};
  const title = data.title || "ELIMU · Nouvelle opération";
  const options = { body: data.body || "Une nouvelle opération financière est disponible.", icon: "../assets/school-logo.png", badge: "../assets/school-logo.png", tag: data.tag || "elimu-finance-operation", data: { url: "./" }, renotify: true };
  e.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const target = list.find((client) => "focus" in client);
    return target ? target.focus() : clients.openWindow(e.notification.data?.url || "./");
  }));
});
// Réseau d'abord ; cache en secours. Les appels Supabase (autre origine) ne sont jamais mis en cache.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
