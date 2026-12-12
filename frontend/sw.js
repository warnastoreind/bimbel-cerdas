/* sw.js — service worker PWA Bimbel Cerdas.
   - Cangkang aplikasi (HTML/CSS/JS/ikon) di-cache dengan nama versi; ganti CACHE_NAME setiap rilis frontend.
   - Navigasi: jaringan dulu, jatuh ke cangkang tersimpan saat offline.
   - Aset same-origin: tampilkan dari cache, perbarui di latar (stale-while-revalidate).
   - Permintaan ke script.google.com dan layanan Google lain TIDAK pernah dicegat (data selalu segar dari server). */

var CACHE_NAME = 'bimbel-cerdas-v1';
var CANGKANG = [
  './', './index.html', './manifest.json',
  './css/app.css', './js/config.js', './js/api.js', './js/ui.js',
  './js/views-siswa.js', './js/views-staf.js', './js/views-konten.js', './js/app.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) { return cache.addAll(CANGKANG); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (kunci) {
        return Promise.all(kunci.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function simpanKeCache(req, res) {
  if (res && res.ok) {
    var salinan = res.clone();
    caches.open(CACHE_NAME).then(function (cache) { cache.put(req, salinan); });
  }
  return res;
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;                       // POST ke API selalu lewat jaringan
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;        // script.google.com, Google Fonts, dll.: biarkan browser

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) { return simpanKeCache(req, res); })
        .catch(function () { return caches.match('./index.html'); })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (hit) {
      var jaringan = fetch(req).then(function (res) { return simpanKeCache(req, res); }).catch(function () { return hit; });
      return hit || jaringan;
    })
  );
});
