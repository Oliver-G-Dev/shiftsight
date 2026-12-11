// sw.js — a basic service worker so ShiftSight opens offline.
// It saves the core files when installed, then serves them from the cache.
// Change CACHE_NAME (v1 → v2) whenever you update the site, so phones get the new files.

const CACHE_NAME = 'shiftsight-v2';

const CORE_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

// Chart.js comes from another website, so it is saved separately.
// If it can't be saved, the rest of the app still works offline.
const CHART_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.6.3/dist/chart.umd.min.js';

// Install: save the core files.
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(CORE_FILES).then(function () {
        return cache.add(CHART_URL).catch(function () {
          // no internet or CDN blocked: skip the chart file
        });
      });
    }),
  );
  self.skipWaiting();
});

// Activate: delete caches from older versions.
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      const oldCaches = [];
      for (let i = 0; i < names.length; i++) {
        if (names[i] !== CACHE_NAME) {
          oldCaches.push(caches.delete(names[i]));
        }
      }
      return Promise.all(oldCaches);
    }),
  );
  self.clients.claim();
});

// Fetch: use the saved copy if there is one, otherwise go to the network.
// Weather requests are never saved, so the forecast is always live.
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') {
    return;
  }
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (saved) {
      if (saved) {
        return saved;
      }
      return fetch(event.request);
    }),
  );
});
