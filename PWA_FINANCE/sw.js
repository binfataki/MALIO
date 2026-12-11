const CACHE='elimu-finance-v6';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(['./','./index.html','./config.js','./styles.css','./teacher-attendance.css','./app.js','./teacher-attendance.js','./manifest.webmanifest','../shared-config.js?v=20261212-shared-2','../assets/school-logo.png']))));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;event.respondWith(fetch(event.request).catch(()=>caches.match(event.request)))});
