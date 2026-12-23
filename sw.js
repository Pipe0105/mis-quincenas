// Guarda la app para que abra sin internet. Sube CACHE cuando cambies archivos.
const CACHE = 'mis-quincenas-v12';
const FILES = ['./', './index.html', './config.js', './manifest.webmanifest', './privacidad.html', './eliminar-cuenta.html',
  './vendor/supabase-2.45.4.js', './vendor/fuentes/fuentes.css',
  './vendor/fuentes/bricolage-600.woff2', './vendor/fuentes/bricolage-800.woff2',
  './vendor/fuentes/plex-sans-400.woff2', './vendor/fuentes/plex-sans-500.woff2', './vendor/fuentes/plex-sans-600.woff2', './vendor/fuentes/plex-mono-500.woff2',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Primero la red (para recibir actualizaciones); si no hay internet usa la copia guardada.
  e.respondWith(fetch(e.request)
    .then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })
      .then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
