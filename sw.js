/* PixBindu Edit offline application shell. */
'use strict';

// Increment this name whenever a deployed release changes cached assets.
var CACHE_NAME = 'pixbindu-shell-3.3.1-c8b456d';
var APP_FILES = [
  './', './index.html', './about.html', './manifest.webmanifest',
  './assets/base.css?v=3.3.0-c8b456d', './assets/app.js?v=3.3.0-c8b456d', './assets/build-watch.js?v=3.3.0-c8b456d',
  './tools/photo/', './tools/photo/index.html', './tools/photo/photo.js?v=3.3.0-c8b456d',
  './tools/lekh/', './tools/lekh/index.html', './tools/lekh/lekh.js?v=3.3.0-c8b456d', './tools/lekh/krutidev.js?v=3.3.0-c8b456d',
  './tools/udhaar/', './tools/udhaar/index.html', './tools/udhaar/data.js?v=3.3.0-c8b456d', './tools/udhaar/udhaar.js?v=3.3.0-c8b456d',
  './tools/sprite/', './tools/sprite/index.html', './tools/sprite/sprite.js?v=3.3.0-c8b456d', './tools/sprite/gif.js?v=3.3.0-c8b456d', './tools/sprite/project.js?v=3.3.0-c8b456d',
  './tools/typing/', './tools/typing/index.html', './tools/typing/typing.js?v=3.3.0-c8b456d', './tools/typing/passages.js?v=3.3.0-c8b456d', './tools/typing/metrics.js?v=3.3.0-c8b456d',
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
  }).then(function () { return self.clients.claim(); }).then(function () {
    // A page that was opened before this worker took over may still be showing
    // the previous build's CSS/JS (the old worker answered from its cache).
    // Reload it once so the document and its stamped files are one build.
    return self.clients.matchAll({ type: 'window' });
  }).then(function (clients) {
    clients.forEach(function (client) {
      if (typeof client.navigate === 'function') {
        client.navigate(client.url).catch(function () { /* closed or cross-origin */ });
      } else {
        client.postMessage({ type: 'pbd-build-reload' });
      }
    });
  }));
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

  // Exact match only: the precached list carries the same ?v=<build> stamp as
  // the HTML, so a request either hits this build's copy or goes to the network.
  // (A loose ignoreSearch match here served the previous build's CSS to the new
  // HTML — the page looked broken until the worker changed.)
  event.respondWith(caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
      }
      return response;
    });
  }));
});
