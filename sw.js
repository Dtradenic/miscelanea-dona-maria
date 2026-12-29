// Guarda la pantalla para abrirla sin internet: primero la red y, si falla o tarda, la copia. Las llamadas al servidor (POST) no se tocan.
const CACHE = 'dona-maria-v3';
const PROPIOS = ['./', 'index.html', 'estilo.css', 'config.js', 'dibujos.js', 'app.js', 'admin.js', 'reportes.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'icono-apple-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(PROPIOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(n => Promise.all(n.filter(x => x.startsWith('dona-maria-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const p = e.request;
  if (p.method !== 'GET' || new URL(p.url).origin !== location.origin) return;
  const red = fetch(p, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(p, c)); } return r; });
  const copia = () => caches.match(p, { ignoreSearch: true }).then(g => g || (p.mode === 'navigate' ? caches.match('index.html') : undefined));
  e.waitUntil(red.catch(() => {}));
  e.respondWith(Promise.race([red.catch(() => null), new Promise(r => setTimeout(r, 4000, null))]).then(r => r || copia().then(g => g || red)));
});
