/* PixBindu Edit offline application shell. */
'use strict';

// Increment this name whenever a deployed release changes cached assets.
var CACHE_NAME = 'pixbindu-shell-3.2.1-686d5e8';
var APP_FILES = [
  './', './index.html', './about.html', './manifest.webmanifest',
  './assets/base.css', './assets/app.js', './assets/build-watch.js',
  './tools/photo/', './tools/photo/index.html', './tools/photo/photo.js',
  './tools/lekh/', './tools/lekh/index.html', './tools/lekh/lekh.js', './tools/lekh/krutidev.js',
  './tools/udhaar/', './tools/udhaar/index.html', './tools/udhaar/data.js', './tools/udhaar/udhaar.js',
  './tools/sprite/', './tools/sprite/index.html', './tools/sprite/sprite.js', './tools/sprite/gif.js', './tools/sprite/project.js',
  './tools/typing/', './tools/typing/index.html', './tools/typing/typing.js', './tools/typing/passages.js', './tools/typing/metrics.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/favicon-32.png', './assets/brand-mark.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return cache.addAll(APP_FILES);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) { return key.indexOf('pixbindu-shell-') === 0 && key !== CACHE_NAME; })
      .map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // The build stamp is how an open tab learns a newer build is live, so it must
  // always come from the network and never be stored.
  if (url.pathname.indexOf('/assets/version.json') >= 0) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(function (response) {
      var copy = response.clone();
      caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
      return response;
    }).catch(function () {
      return caches.match(request).then(function (cached) {
        if (cached) return cached;
        return caches.match(new URL('./index.html', self.registration.scope).toString());
      });
    }));
    return;
  }

  event.respondWith(caches.match(request).then(function (cached) {
    if (cached) return cached;
    // A stamped URL (app.js?v=<build>) is a new cache key; fall back to the
    // precached copy of the same file so offline use still works.
    return caches.match(request, { ignoreSearch: true }).then(function (fallback) {
      if (fallback) return fallback;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    });
  }));
});
