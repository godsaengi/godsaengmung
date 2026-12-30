// Static site only. API and personalized documents must never enter this cache.
const prefix = 'godsaengmung-shell-';
const cacheName = prefix + 'v4';
const root = new URL('./', self.location.href);
const paths = ['./', 'scroll.css?v=4', 'scroll.js?v=app2', 'install.js?v=4',
  'account.js?v=4', 'puppy.js?v=1', 'meadow.svg', 'manifest.webmanifest', 'mung-192.png', 'mung-512.png'];
const shell = new Map(paths.map(p => {
  const url = new URL(p, root);
  return [url.pathname, url.href];
}));
shell.set(root.pathname + 'index.html', root.href);
async function prepare(repair) {
  const cache = await caches.open(cacheName);
  const missing = [];
  for (const path of paths) {
    const url = new URL(path, root);
    if (!(await cache.match(url))) missing.push(new Request(url, {cache:'reload'}));
  }
  if (!missing.length) return true;
  if (!repair) return false;
  await cache.addAll(missing);
  return prepare(false);
}
self.addEventListener('install', event => event.waitUntil((async () => {
  if (!await prepare(true)) throw Error('Incomplete quiz cache');
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== cacheName).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('message', event => {
  if (event.data?.type !== 'quiz-cache' || !event.ports[0]) return;
  event.waitUntil(prepare(event.data.repair === true)
    .then(ready => event.ports[0].postMessage(ready))
    .catch(() => event.ports[0].postMessage(false)));
});
self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  const key = shell.get(url.pathname);
  if (request.method !== 'GET' || url.origin !== root.origin || !key) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok || response.status < 500) return response;
      return await caches.match(key, {cacheName}) || response;
    } catch (err) {
      const offline = await caches.match(key, {cacheName});
      if (offline) return offline;
      throw err;
    }
  })());
});