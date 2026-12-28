// Guarda la app en el teléfono para poder ver el itinerario sin señal en el metro.
const V = 'ruta-nyc-18';
const CORE = ['./', 'styles.css', 'app.js', 'router.js', 'plan.js', 'review.js', 'legal.js', 'cuenta.js', 'mosaic.js', 'mapstyle.js', 'share.js', 'i18n.js', 'pdf.js', 'config.js', 'data/subway.json', 'data/places.json', 'data/grades.json', 'data/osm.json', 'data/map-style.json', 'data/alerts.json', 'data/en.json', 'data/pt.json', 'data/fr.json', 'data/fonts.json', 'vendor/pdf-title.ttf', 'vendor/pdf-text.ttf', 'vendor/pdf-bold.ttf', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/sortable.min.js', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css', 'vendor/leaflet-maplibre-gl.js', 'vendor/jost.woff2', 'vendor/figtree.woff2', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
});
