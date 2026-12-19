// Service Worker для АСОШ №2
// Обеспечивает мгновенный запуск в Android APK (MConvertor) и оффлайн-доступ

const CACHE_NAME = 'asosh2-apk-cache-v6';
// Пути считаются от папки, где лежит sw.js (на GitHub Pages это /asosh-timer/)
const BASE = new URL('./', self.location).pathname;
const ASSETS_TO_CACHE = [BASE, BASE + 'index.html', BASE + 'manifest.json', BASE + 'icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return (async () => {
        const html = await fetch(BASE + 'index.html', {cache:'no-store'});
        if (!html.ok) throw Error('index');
        const source = await html.clone().text();
        const urls = [...source.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)]
          .map(m => new URL(m[1],html.url)).filter(u=>u.origin===self.location.origin);
        await Promise.all(urls.map(u=>cache.add(u.href)));
        await cache.put(BASE+'index.html',html.clone());
        await cache.put(BASE,html);
        await Promise.allSettled(ASSETS_TO_CACHE.slice(2).map(u=>cache.add(u)));
      })().catch(() => {
        // Продолжаем даже если отдельные файлы недоступны при первой установке
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key.startsWith('asosh2-apk-cache-') && key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Пропускаем не-GET запросы и чужие домены (например, Firebase)
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // Проверка новой версии (version.json) и API-запросы всегда идут напрямую в сеть без кэша
  if (url.pathname.endsWith('/version.json') || url.pathname.startsWith('/api/')) return;

  const saveCopy = (response) => {
    if (response && response.status === 200) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
    }
    return response;
  };

  // Страницу всегда берём из сети: в ней ссылки на файлы текущей версии.
  // Из кэша — только без интернета. Иначе после обновления сайта старая страница
  // ссылается на удалённые файлы и показывается белый экран.
  // При плохом Wi-Fi ждём сеть не дольше 4 с, потом показываем страницу из кэша.
  if (event.request.mode === 'navigate') {
    const fromCache = () => caches.match(event.request).then((r) => r || caches.match(BASE + 'index.html'));
    const network = fetch(event.request, { cache: 'no-store' }).then(saveCopy);
    network.catch(() => {});
    const slow = new Promise((resolve) => setTimeout(resolve, 4000))
      .then(fromCache)
      .then((cached) => cached || network);
    event.respondWith(Promise.race([network, slow]).catch(fromCache));
    return;
  }

  // Остальные файлы (JS, CSS, иконки) имеют хэш в имени и не меняются: сначала кэш, потом сеть
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then(saveCopy))
  );
});
