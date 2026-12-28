// GitHub Pages only. Never store API responses or personalized pages.
const prefix = 'godsaengmung-shell-';
const cacheName = prefix + 'v2';
const root = new URL('./', self.location.href);
const paths = ['./', 'scroll.css?v=app2', 'scroll.js?v=app2', 'install.js?v=app1',
  'puppy.js?v=1', 'meadow.svg', 'manifest.webmanifest', 'mung-192.png', 'mung-512.png'];
const shell = new Map(paths.map(p => {
  const url = new URL(p, root);
  return [url.pathname, url.href];
}));
shell.set(root.pathname + 'index.html', root.href);
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(paths.map(p => new Request(new URL(p, root), {cache:'reload'})));
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== cacheName).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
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