/* Macedonia sin conexión: guarda el juego entero en la primera visita.
   Con red se usa siempre lo último publicado; sin red (o si tarda), lo guardado. */
const CAJON = 'macedonia-3';
const LETRAS = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Nunito:wght@700;800;900&display=swap';
const FICHEROS = ['./', 'css/estilo.css', 'lib/matter-fijo.js', 'js/motor.js', 'js/puzles.js', 'js/dibujos.js', 'js/sonido.js', 'js/nube.js', 'js/juego.js', 'manifest.webmanifest', 'img/icono-192.png', 'img/icono-512.png'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CAJON); await c.addAll(FICHEROS.map(f => new Request(f, { cache: 'reload' })));
  try {                                 // las letras, si se puede: el juego funciona también sin ellas
    const r = await fetch(LETRAS), css = await r.clone().text(); await c.put(LETRAS, r);
    await Promise.all([...css.matchAll(/\/\* latin \*\/[^}]*url\((https:[^)]+)\)/g)].map(m => c.add(m[1])));
  } catch (x) { }
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('macedonia-') && k !== CAJON) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const letra = u.hostname.startsWith('fonts.'); if (u.origin !== location.origin && !letra) return;
  e.respondWith((async () => {
    const c = await caches.open(CAJON), hay = await c.match(e.request, { ignoreSearch: !letra });
    if (letra && hay) return hay;
    const red = fetch(e.request).then(r => { if (r.ok && !u.search) c.put(e.request, r.clone()); return r; });
    if (!hay) return red;
    return Promise.race([red.catch(() => hay), new Promise(s => setTimeout(() => s(hay), 3000))]);
  })());
});
