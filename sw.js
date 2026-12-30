// Service worker do Servir Volunt+írios: permite instalar o app e abrir mesmo com internet fraca.
// P+íginas: tenta a internet primeiro (assim sempre vem a vers+úo nova) e guarda uma c+¦pia para quando estiver offline.
const CACHE = 'servir-v145';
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
  if (url.pathname.startsWith(`${prefix}kids/`) || url.pathname.startsWith(`${prefix}followup/`)) return; // apps embutidos t+¬m o pr+¦prio service worker
  event.respondWith(
    (async () => {
      // Tempo-limite: rede lenta no celular n+úo pode deixar a tela esperando para sempre.
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 120000);
      try {
        const res = await fetch(req, { signal: ctrl.signal });
        clearTimeout(timer);
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
        return res;
      } catch {
        clearTimeout(timer);
        const hit = await caches.match(req);
        return hit || caches.match('./');
      }
    })(),
  );
});





