/* 李颖的工作台 · PWA 离线缓存（外观阶段骨架） */
var CACHE_NAME = 'liying-workbench-v4';
var CACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './store.js',
  './knowledge.js',
  './app.js',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return cache.addAll(CACHE_ASSETS);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  e.respondWith(caches.match(e.request).then(function (cached) {
    return cached || fetch(e.request).then(function (resp) {
      var copy = resp.clone();
      caches.open(CACHE_NAME).then(function (cache) { cache.put(e.request, copy); });
      return resp;
    }).catch(function () { return cached; });
  }));
});
