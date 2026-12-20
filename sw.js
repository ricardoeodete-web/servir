// Service worker do Servir Voluntários: permite instalar o app e abrir mesmo com internet fraca.
// Páginas: tenta a internet primeiro (assim sempre vem a versão nova) e guarda uma cópia para quando estiver offline.
const CACHE = 'servir-v75';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // dados do Supabase nunca passam pelo cache
  const url = new URL(req.url);
  const scopePath = new URL(self.registration.scope).pathname;
  const prefix = scopePath.endsWith('/') ? scopePath : scopePath + '/';
  if (url.pathname.startsWith(`${prefix}kids/`) || url.pathname.startsWith(`${prefix}followup/`)) return; // apps embutidos têm o próprio service worker
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./'))),
  );
});
