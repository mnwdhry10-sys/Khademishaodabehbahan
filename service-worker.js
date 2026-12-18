const CACHE_NAME = 'khademin-apps-v3';
const APP_SHELL = [
  './',
  './index.html',
  './site-manifest.webmanifest',
  './images.jpg',
  './admin.html',
  './manifest.webmanifest',
  './app-icon.svg'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const appFiles = ['/index.html','/site-manifest.webmanifest','/images.jpg','/admin.html','/manifest.webmanifest','/app-icon.svg'];
  if (appFiles.some(path => url.pathname.endsWith(path)) || url.pathname.endsWith('/')) {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(() => caches.match(request)));
  }
});