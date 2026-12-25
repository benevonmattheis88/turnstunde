import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pruefeStrecken, zusatzAb, passende, rennteile, kilometer, karte, vorschau, starts, gruppen } from '../js/strecken.js';
import { pruefe } from '../js/speicher.js';

// Erfundene Strecken in einem Ort, den es nicht gibt.
const s = (id, km, mehr = {}) => ({ id, name: `Runde ${id}`, start: 'Mühle', km, anteil: 0.5, rennkm: [], stationen: [{ name: 'Mühle', km: 0 }, { name: 'Mühle', km }], linie: `0,0 ${Math.round(km * 500)},0 0,0`, ...mehr });
const datei = (...strecken) => ({ art: 'turnstunde-strecken', version: 1, quelle: 'Karte', wasser: [['0,0 100,0 100,100']], rennen: '0,0 500,0', orte: [{ name: 'Mühle', x: 0, y: 0 }], strecken });

test('Fremde und kaputte Dateien werden abgelehnt', () => {
  for (const roh of [null, {}, [], { art: 'turnstunde-strecken' }, { version: 1, verlauf: [] }, datei(), datei({ id: 'a' }), datei(s('a', 5, { linie: 'M0 0"/><script>' }))]) assert.equal(pruefeStrecken(roh), null);
});
test('Brauchbare Strecken bleiben, unbrauchbare fallen heraus', () => {
  const d = pruefeStrecken(datei(s('a', 5), s('B!', 6), s('c', 7, { linie: '1,2' }), s('d', NaN), s('e', 8.04)));
  assert.deepEqual(d.strecken.map(x => [x.id, x.km]), [['a', 5], ['e', 8]]);
  assert.deepEqual(pruefeStrecken(JSON.parse(JSON.stringify(d))), d);
});
test('Eingeschleustes HTML wird nur als Text gezeigt', () => {
  const d = pruefeStrecken({ ...datei(s('a', 5, { name: '<img src=x onerror=alert(1)>', start: '"><b>' })), quelle: '<i>', orte: [{ name: '<u>Ort', x: 1200, y: 0 }], wasser: [['0,0" onload="x']] });
  const h = karte(d, d.strecken[0]);
  assert.ok(!/<img|<b>|<i>|<u>|onload="x/.test(h)); assert.equal(d.wasser.length, 0);
});
test('Der Vermerk zu einer Strecke bleibt erhalten', () => {
  const d = pruefeStrecken(datei(s('a', 5), s('b', 6, { start: 'Turm', zusatz: 'mit Hund' }), s('c', 7, { zusatz: 7 })));
  assert.deepEqual(d.strecken.map(x => x.zusatz), [null, 'mit Hund', null]);
  assert.equal(zusatzAb(d, 'Turm'), 'mit Hund'); assert.equal(zusatzAb(d, 'Mühle'), null);
});
test('Die ganze Liste ist nach Startort und Länge unterteilt, keine Strecke fehlt oder kommt doppelt vor', () => {
  const d = pruefeStrecken(datei(s('a', 10), s('b', 6), s('c', 6.1), s('d', 21, { start: 'Turm', zusatz: 'mit Hund' }), s('e', 0.8), s('f', 15), s('g', 15.1)));
  const g = gruppen(d);
  assert.deepEqual(g.map(x => [x.start, x.zusatz, x.strecken.length]), [['Mühle', null, 6], ['Turm', 'mit Hund', 1]]);
  assert.deepEqual(g[0].laengen.map(l => [l.titel, ids(l)]), [['Bis 6 km', ['e', 'b']], ['6 bis 10 km', ['c', 'a']], ['10 bis 15 km', ['f']], ['Über 15 km', ['g']]]);
  assert.deepEqual(g[1].laengen.map(l => l.titel), ['Über 15 km']);
  for (const x of g) assert.deepEqual(x.laengen.flatMap(ids), ids(x));
});
const ids = p => p.strecken.map(x => x.id);
test('Vorgeschlagen wird, was zur Länge passt', () => {
  const d = pruefeStrecken(datei(s('a', 5), s('b', 7), s('c', 7.4), s('d', 11, { start: 'Turm' }), s('e', 10.8), s('f', 14)));
  assert.deepEqual(ids(passende(d, 7)), ['b', 'c']);
  assert.deepEqual(ids(passende(d, 11)), ['d', 'e']);
  assert.deepEqual(ids(passende(d, 11, { start: 'Mühle' })), ['e']);
  assert.deepEqual(ids(passende(d, 14, { bis: 13 })), ['d', 'e', 'c']);          // nichts in der Nähe, das kurz genug ist
  assert.deepEqual([passende(d, 14, { bis: 13 }).genau, passende(d, 14).genau], [false, true]);
  assert.deepEqual(passende(d, 3, { bis: 3 }), { genau: false, strecken: [] });
  assert.deepEqual(starts(d), ['Mühle', 'Turm']);
});
test('Bei gleicher Länge gewinnen mehr Ufer und mehr Rennstrecke, zu lang ist schlechter als zu kurz', () => {
  const erste = (km, x, ...l) => ids(passende(pruefeStrecken(datei(...l)), km, x))[0];
  assert.equal(erste(10, {}, s('a', 10, { anteil: 0.2 }), s('b', 10, { anteil: 1 })), 'b');
  assert.equal(erste(10, {}, s('rennen', 10, { anteil: 1, ufer: 0.2 }), s('wasser', 10, { anteil: 0.5, ufer: 0.9 })), 'wasser');
  assert.equal(erste(10, {}, s('lang', 10.6), s('kurz', 9.3)), 'kurz');
  assert.equal(erste(10, { zuletzt: ['a', null] }, s('a', 10), s('b', 10.2)), 'b');                 // Abwechslung
});
test('Kleines Kartenbild: Wasser, Strecke und Start, ohne Namen', () => {
  const d = pruefeStrecken(datei(s('a', 5, { name: '<img src=x>' }))), h = vorschau(d, d.strecken[0]);
  assert.match(h, /^<svg class="vorschau" viewBox="-?\d+ -?\d+ \d+ \d+" aria-hidden="true">/);
  assert.ok(h.includes('class="wasser"') && h.includes(d.strecken[0].linie) && h.includes('class="start"') && !/<text|<img/.test(h));
  const [, , b, hoch] = /viewBox="([^"]+)"/.exec(h)[1].split(' ').map(Number);
  assert.ok(Math.abs(hoch / b - 0.8) < 0.01);
});
test('Kilometerpunkte liegen im richtigen Abstand', () => {
  const [d] = pruefeStrecken(datei(s('a', 4, { linie: '0,0 1000,0 1000,1000 0,1000 0,0' }))).strecken;
  assert.deepEqual(kilometer(d).map(m => [m.km, Math.round(m.x), Math.round(m.y)]), [[1, 1000, 0], [2, 1000, 1000], [3, 0, 1000]]);
});
test('Rennteile stehen als Satz da', () => {
  assert.equal(rennteile({ rennkm: [[3.1, 5], [10.1, 17.4], [18.3, 20.4]] }), '3 bis 5, 10 bis 17 und 18 bis 20');
  assert.equal(rennteile({ rennkm: [[3.1, 3.4]] }), '');
});
test('Strecken und Startort überstehen Speichern und Sichern', () => {
  const z = pruefe({ version: 1, einstellungen: { startort: 'Mühle' }, strecken: datei(s('a', 5)) });
  assert.equal(z.strecken.strecken.length, 1); assert.equal(z.einstellungen.startort, 'Mühle');
  assert.deepEqual(pruefe(JSON.parse(JSON.stringify(z))).strecken, z.strecken);
  assert.equal(pruefe({ einstellungen: { startort: 'Mühle' } }).einstellungen.startort, null);
});
