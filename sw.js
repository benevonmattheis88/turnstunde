// Hält die App auf dem iPhone verfügbar, auch ohne Netz. VERSION bei jeder Änderung hochzählen.
const VERSION = 'turnstunde-1';
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/ablauf.js', 'js/html.js', 'js/plan.js', 'js/speicher.js', 'js/ton.js', 'js/uebungen.js',
  'medien/icon-180.png', 'medien/icon-192.png', 'medien/liegestuetz-erhoeht.mp4', 'medien/liegestuetz-erhoeht.jpg', 'medien/rudern.mp4', 'medien/rudern.jpg'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION && n.startsWith('turnstunde-')).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const treffer = await caches.match(e.request, { ignoreSearch: true });
    if (!treffer) return fetch(e.request);
    const bereich = /^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get('range') || '');
    if (!bereich) return treffer;
    // Safari holt Videos stückweise und spielt sie sonst nicht ab.
    const daten = await treffer.arrayBuffer();
    const von = Number(bereich[1]), bis = Math.min(bereich[2] ? Number(bereich[2]) : Infinity, daten.byteLength - 1);
    if (von > bis) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${daten.byteLength}` } });
    return new Response(daten.slice(von, bis + 1), { status: 206, headers: {
      'Content-Type': treffer.headers.get('Content-Type') || 'video/mp4', 'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${von}-${bis}/${daten.byteLength}`, 'Content-Length': String(bis - von + 1) } });
  })());
});
