const CACHE_NAME = 'tupperlabs-static-v15';
const APP_FILES = [
  '/', '/index.html', '/explore.html', '/studio.html', '/complex.html', '/mathematics.html', '/projects.html', '/presentation.html',
  '/styles.css?v=15', '/assets/lucide-icons.svg', '/assets/LUCIDE-LICENSE.txt', '/fonts/geist-sans-variable.woff2', '/fonts/geist-mono-variable.woff2', '/fonts/geist-pixel-square.woff2', '/fonts/OFL.txt', '/src/site.js', '/src/landing.js', '/src/explorer.js', '/src/studio-page.js', '/src/studio-view.js', '/src/complex-page.js', '/src/complex-math.js',
  '/src/presentation-page.js', '/src/math.js', '/favicon.svg', '/sw.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('tupperlabs-') && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || caches.match('/index.html')));
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
    return response;
  })));
});
