const C = 'garage-v3';
const ASSETS = ['./', 'index.html', 'config.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS.map(a => new Request(a, {cache: 'reload'})))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // Only clean up this app's own old caches; other apps on the same site keep theirs.
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('garage-') && k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never touch Firebase / Google API traffic. Only our own files and the Firebase SDK scripts are cached.
  const sdk = url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  if (url.origin !== self.location.origin && !sdk) return;

  // config.js: network first, so editing it takes effect on the next load.
  if (url.origin === self.location.origin && url.pathname.endsWith('/config.js')) {
    e.respondWith(
      fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(C).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // Everything else: show the cached copy instantly, refresh in the background.
  e.respondWith(
    caches.open(C).then(cache =>
      cache.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    )
  );
});
