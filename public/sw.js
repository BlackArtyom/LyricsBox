const CACHE = 'lyricsbox-v2';
const ASSETS = ['/manifest.json', '/icon.svg', '/presets.js', '/profiles.js', '/motion-engine.js', '/public/profiles.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname === '/events' || u.pathname === '/lyrics' || u.pathname === '/cover' || u.pathname === '/img' || u.pathname === '/cmd') {
    return;
  }
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
