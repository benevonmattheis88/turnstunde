// Hält die App auf dem iPhone verfügbar, auch ohne Netz. VERSION bei jeder Änderung hochzählen.
const VERSION = 'turnstunde-5';
// Filme liegen getrennt und bleiben bei neuen App-Fassungen erhalten. Nur hochzählen, wenn sie neu gerendert wurden.
const FILME = 'turnstunde-filme-1';
const DATEIEN = ['./', 'index.html', 'kalender.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/ablauf.js', 'js/diagramm.js', 'js/html.js', 'js/kalender.js', 'js/kalenderseite.js', 'js/laufplan.js', 'js/plan.js', 'js/speicher.js', 'js/strecken.js', 'js/ton.js', 'js/uebungen.js',
  'medien/icon-180.png', 'medien/icon-192.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION && n !== FILME && n.startsWith('turnstunde-')).map(n => caches.delete(n)))).then(() => self.clients.claim())));

const istFilm = url => /\/medien\/(flach|raum)\/[a-z]+-\d\.(mp4|jpg)$/.test(new URL(url, location.href).pathname);
// Holt einen Film immer ganz und merkt ihn sich.
async function holeFilm(url) {
  const antwort = await fetch(url, { cache: 'no-cache' });
  if (antwort.ok) await (await caches.open(FILME)).put(url, antwort.clone());
  return antwort;
}
self.addEventListener('message', e => {
  if (!Array.isArray(e.data?.filme)) return;
  e.waitUntil((async () => {
    const c = await caches.open(FILME);
    try { for (const f of e.data.filme) if (istFilm(f) && !(await c.match(f))) await holeFilm(f); } catch { /* kein Netz: beim nächsten Start geht es weiter */ }
  })());
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    let treffer = await caches.match(e.request, { ignoreSearch: true });
    if (!treffer && !istFilm(e.request.url)) return fetch(e.request);
    treffer ??= await holeFilm(e.request.url);
    if (!treffer.ok) return treffer;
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
