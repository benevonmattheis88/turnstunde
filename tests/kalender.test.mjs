import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STANDARD, krafttage, vorschlagTage } from '../js/plan.js';
import { woche, packe, packeAus, kalenderdatei, tagSchluessel } from '../js/kalender.js';
import { pruefe } from '../js/speicher.js';

const e = { ...STANDARD, kraftZeit: '19:15' };
const tage = [0, 4];
const DI = new Date(2026, 11, 29, 12, 0);      // Dienstagmittag, die Woche geht über Neujahr
const kurz = w => w.termine.map(t => `${tagSchluessel(t.start).slice(5)} ${t.start.getHours()}:${t.start.getMinutes()}`);

test('Eine Woche: jeder Krafttag genau einmal, sonst nichts', () => {
  const w = woche(e, tage, DI);
  assert.deepEqual([w.ab, w.bis], ['2026-12-30', '2027-01-05']);
  assert.deepEqual([woche(e, [1, 4], DI).ab, woche(e, [1, 4], DI).termine.length], ['2026-12-29', 2]);
  assert.deepEqual(kurz(w), ['01-01 19:15', '01-04 19:15']);
  assert.deepEqual(w.termine.map(t => t.minuten), [20, 20]);
});

test('Ist heute alles vorbei, beginnt die Woche morgen und bleibt vollständig', () => {
  const w = woche(e, [1, 4], new Date(2026, 11, 29, 21, 0));
  assert.equal(w.ab, '2026-12-30');
  assert.deepEqual(kurz(w), ['01-01 19:15', '01-05 19:15']);
});

test('Die nächste Woche schließt lückenlos an', () => {
  const a = woche(e, [1, 4], DI), b = woche(e, [1, 4], DI, a.bis);
  assert.equal(b.ab, '2027-01-05');
  assert.equal(new Set([...kurz(a), ...kurz(b)]).size, 4);
  assert.equal(woche(e, [1, 4], DI, '2026-12-01').ab, '2026-12-29');      // lange her: wieder ab heute
});

test('Übergabe: hin und zurück gleich, Fremdes wird abgelehnt', () => {
  const w = woche(e, tage, DI);
  assert.deepEqual(packeAus(`#${packe(w.termine, 30)}`), { erinnerung: 30, termine: w.termine });
  assert.equal(packeAus(packe(w.termine, null)).erinnerung, null);
  for (const x of ['', '#', '#v1_30', '#v2_30_kraft.202612291800.20', '#v1_30_<img>.202612291800.20', '#v1_30_kraft.202602301800.20', '#v1_30_kraft.202612292500.20', '#v1_30_kraft.202612291800.0', '#v1_30_lauf.202612291800.45'])
    assert.equal(packeAus(x), null, x);
});

test('Kalenderdatei: Uhrzeit bleibt über die Zeitumstellung richtig, Erinnerung stimmt', () => {
  const vor = woche(e, tage, new Date(2027, 2, 26, 12)), text = kalenderdatei(vor.termine, 60, DI);
  assert.ok(vor.termine.every(t => t.start.getHours() === 19));
  assert.equal(text.match(/BEGIN:VEVENT/g).length, vor.termine.length);
  assert.equal(text.match(/TRIGGER:-PT60M/g).length, vor.termine.length);
  assert.ok(!kalenderdatei(vor.termine, null, DI).includes('VALARM'));
  for (const z of text.split('\r\n')) assert.ok(Buffer.byteLength(z) <= 75 && !z.includes('\n'), z);
  assert.equal(new Set(text.match(/UID:.+/g)).size, vor.termine.length);
});

test('Einstellungen: gewählte Tage gehen vor, Unsinn wird verworfen', () => {
  assert.deepEqual(krafttage({ ...e, krafttage: [2, 5] }), [2, 5]);
  assert.deepEqual(krafttage(e), vorschlagTage(e));
  const p = x => pruefe({ einstellungen: x }).einstellungen;
  assert.deepEqual(p({ proWoche: 2, krafttage: [5, 2] }).krafttage, [2, 5]);
  assert.equal(p({ proWoche: 2, krafttage: [5] }).krafttage, null);
  assert.equal(p({ kraftZeit: '25:00' }).kraftZeit, '18:00');
  assert.equal(p({ erinnerung: null }).erinnerung, null);
  assert.equal(p({}).erinnerung, 30);
  assert.equal(pruefe({ kalenderBis: '<b>' }).kalenderBis, null);
});

test('Offline-Liste enthält alle Programmdateien', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['kalender.html', 'index.html', 'css/app.css', ...readdirSync(new URL('../js', import.meta.url)).map(n => `js/${n}`)]) assert.ok(sw.includes(`'${f}'`), f);
});
