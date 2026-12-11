/* Service worker de "Un diciembre para Memi": deja la página guardada para verla sin internet y muestra los avisos. */
const VERSION = "memi-v1";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(["./", "./index.html"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== "memi-meta").map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Con internet baja la versión más nueva; sin internet usa la que quedó guardada. */
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(r)
      .then(resp => {
        if (resp && resp.ok) { const copia = resp.clone(); caches.open(VERSION).then(c => c.put(r, copia)); }
        return resp;
      })
      .catch(() => caches.match(r).then(x => x || caches.match("./index.html")))
  );
});

/* Avisos diarios */
async function prefs() {
  try { const c = await caches.open("memi-meta"), r = await c.match("./__prefs"); return r ? await r.json() : {}; }
  catch (e) { return {}; }
}
function disponible() {
  const n = new Date();
  if (n.getFullYear() < 2026) return 0;
  if (n.getFullYear() > 2026) return 24;
  if (n.getMonth() < 11) return 0;
  return Math.min(24, n.getDate());
}
async function avisar() {
  const p = await prefs();
  if (!p.on) return;
  const av = disponible(), n = new Date(), hm = (p.hora || "12:00").split(":").map(Number);
  if (av < 1 || (p.last || 0) >= av || n.getHours() * 60 + n.getMinutes() < hm[0] * 60 + hm[1]) return;
  await self.registration.showNotification("🎁 Un diciembre para Memi", {
    body: "Ya está el regalo del día " + av + ". Nube te espera. ♡",
    tag: "memi-diario"
  });
  const c = await caches.open("memi-meta");
  await c.put("./__prefs", new Response(JSON.stringify({ ...p, last: av }), { headers: { "Content-Type": "application/json" } }));
}
self.addEventListener("message", e => { if (e.data === "avisar") e.waitUntil(avisar()); });
self.addEventListener("periodicsync", e => { if (e.tag === "memi-diario") e.waitUntil(avisar()); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => l.length ? l[0].focus() : clients.openWindow("./")));
});
