import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pruefeStrecken, zusatzAb, passende, vorschlaege, rennteile, kilometer, karte, starts } from '../js/strecken.js';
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
test('Vorgeschlagen wird, was zur geplanten Länge passt', () => {
  const d = pruefeStrecken(datei(s('a', 5), s('b', 7), s('c', 7.4), s('d', 11, { start: 'Turm' }), s('e', 10.8), s('f', 14)));
  assert.deepEqual(passende(d, 7).map(x => x.id), ['b', 'c']);
  assert.deepEqual(passende(d, 11).map(x => x.id), ['d', 'e']);
  assert.deepEqual(passende(d, 11, 'Mühle').map(x => x.id), ['e']);
  assert.deepEqual(passende(d, 30), []);
  assert.deepEqual(starts(d), ['Mühle', 'Turm']);
});
test('Bei gleicher Länge gewinnen mehr Ufer und mehr Rennstrecke, zu lang ist schlechter als zu kurz', () => {
  const d = pruefeStrecken(datei(s('a', 10, { anteil: 0.2 }), s('b', 10, { anteil: 1 })));
  assert.equal(passende(d, 10)[0].id, 'b');
  const u = pruefeStrecken(datei(s('rennen', 10, { anteil: 1, ufer: 0.2 }), s('wasser', 10, { anteil: 0.5, ufer: 0.9 })));
  assert.equal(passende(u, 10)[0].id, 'wasser');
  const e = pruefeStrecken(datei(s('lang', 10.6), s('kurz', 9.3)));
  assert.equal(passende(e, 10)[0].id, 'kurz');
});
test('In einer Woche kommt keine Strecke doppelt, kurze Läufe wechseln', () => {
  const d = pruefeStrecken(datei(s('a', 5), s('b', 5.1), s('c', 5.2), s('l', 12)));
  const l = [{ art: 'locker', km: 5 }, { art: 'zuegig', km: 5 }, { art: 'lang', km: 12 }];
  for (let w = 0; w < 6; w++) { const v = vorschlaege(d, l, w).map(x => x.id); assert.equal(new Set(v).size, 3); assert.equal(v[2], 'l'); }
  assert.notEqual(vorschlaege(d, l, 0)[0].id, vorschlaege(d, l, 1)[0].id);
  assert.deepEqual(vorschlaege(d, [{ art: 'rennen', km: 21.1 }, { art: 'lang', km: 30 }], 0), [null, null]);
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
