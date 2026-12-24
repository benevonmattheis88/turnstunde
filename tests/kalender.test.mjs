import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STANDARD, krafttage, vorschlagTage } from '../js/plan.js';
import { woche, packe, packeAus, kalenderdatei, ueberschneidungen, tagSchluessel } from '../js/kalender.js';
import { pruefe } from '../js/speicher.js';

const e = { ...STANDARD, lauftage: [1, 3, 6], langerLauf: 6, kraftZeit: '19:15', laufZeit: '17:30', langZeit: '09:00' };
const tage = [0, 4];
const DI = new Date(2026, 11, 29, 12, 0);      // Dienstagmittag, die Woche geht über Neujahr
const kurz = w => w.termine.map(t => `${tagSchluessel(t.start).slice(5)} ${t.art} ${t.start.getHours()}:${t.start.getMinutes()}`);

test('Eine Woche: jeder Trainingstag genau einmal, mit eigener Uhrzeit', () => {
  const w = woche(e, tage, DI);
  assert.deepEqual([w.ab, w.bis], ['2026-12-29', '2027-01-04']);
  assert.deepEqual(kurz(w), ['12-29 lauf 17:30', '12-31 lauf 17:30', '01-01 kraft 19:15', '01-03 lang 9:0', '01-04 kraft 19:15']);
  assert.deepEqual(w.termine.map(t => t.minuten), [45, 45, 20, 90, 20]);
});

test('Ist heute alles vorbei, beginnt die Woche morgen und bleibt vollständig', () => {
  const w = woche(e, tage, new Date(2026, 11, 29, 21, 0));
  assert.equal(w.ab, '2026-12-30');
  assert.equal(w.termine.length, 5);
  assert.ok(kurz(w).includes('01-05 lauf 17:30'));
});

test('Die nächste Woche schließt lückenlos an', () => {
  const a = woche(e, tage, DI), b = woche(e, tage, DI, a.bis);
  assert.equal(b.ab, '2027-01-05');
  assert.equal(new Set([...kurz(a), ...kurz(b)]).size, 10);
  assert.equal(woche(e, tage, DI, '2026-12-01').ab, '2026-12-29');      // lange her: wieder ab heute
});

test('Übergabe: hin und zurück gleich, Fremdes wird abgelehnt', () => {
  const w = woche(e, tage, DI);
  assert.deepEqual(packeAus(`#${packe(w.termine, 30)}`), { erinnerung: 30, termine: w.termine });
  assert.equal(packeAus(packe(w.termine, null)).erinnerung, null);
  for (const x of ['', '#', '#v1_30', '#v2_30_kraft.202612291800.20', '#v1_30_<img>.202612291800.20', '#v1_30_kraft.202602301800.20', '#v1_30_kraft.202612292500.20', '#v1_30_kraft.202612291800.0'])
    assert.equal(packeAus(x), null, x);
});

test('Kalenderdatei: Uhrzeit bleibt über die Zeitumstellung richtig, Erinnerung stimmt', () => {
  const vor = woche(e, tage, new Date(2027, 2, 26, 12)), text = kalenderdatei(vor.termine, 60, DI);
  assert.ok(vor.termine.every(t => t.start.getHours() === { kraft: 19, lauf: 17, lang: 9 }[t.art]));
  assert.equal(text.match(/BEGIN:VEVENT/g).length, vor.termine.length);
  assert.equal(text.match(/TRIGGER:-PT60M/g).length, vor.termine.length);
  assert.ok(!kalenderdatei(vor.termine, null, DI).includes('VALARM'));
  for (const z of text.split('\r\n')) assert.ok(Buffer.byteLength(z) <= 75 && !z.includes('\n'), z);
  assert.equal(new Set(text.match(/UID:.+/g)).size, vor.termine.length);
});

test('Überschneidungen am selben Tag werden erkannt', () => {
  assert.equal(ueberschneidungen(woche({ ...e, kraftZeit: '18:00' }, [1], DI).termine).length, 1);
  assert.equal(ueberschneidungen(woche(e, [1], DI).termine).length, 0);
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
