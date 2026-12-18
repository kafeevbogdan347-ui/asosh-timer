const BASE = new URL('./', self.location).pathname;
const PREFIX = 'asosh-timer:' + BASE + ':';
const CACHE_NAME = PREFIX + '__SHIELD_REV__';
const files = [BASE, BASE + 'index.html', BASE + 'manifest.json', BASE + 'icon.svg', /* preload */];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(files)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(PREFIX) && key !== CACHE_NAME)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.pathname.startsWith(BASE) || request.headers.has('authorization')) return;
  const path = url.pathname.slice(BASE.length);
  if (path === 'version.json' || path.startsWith('api/')) return;
  if (request.mode === 'navigate' && (!path || path === 'index.html')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const fallback = () => cache.match(BASE + 'index.html');
      const network = fetch(request,{cache:'no-store'});
      const slow = new Promise(resolve => setTimeout(resolve,4000)).then(fallback);
      return (await Promise.race([network,slow]).catch(fallback)) || network;
    })());
  } else if (!url.search && files.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache =>
      (await cache.match(request)) || fetch(request)));
  }
});
