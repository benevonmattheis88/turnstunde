import test from 'node:test';
import assert from 'node:assert/strict';
import { empfehlung, form, prognose, tempo, alsTempo, dauer, beschreibung, beineRuhen, TITEL, GIPFEL } from '../js/laufen.js';
import { STANDARD, vorschlagTage } from '../js/plan.js';
import { pruefe, sicherungFaellig, laeufeDatei, pruefeLaeufe, fuegeLaeufeHinzu } from '../js/speicher.js';
import { tagSchluessel } from '../js/kalender.js';

// Erfundene Angaben: Rennen an einem Sonntag.
const RENNEN = '2027-05-09', HEUTE = '2027-01-11';
const e = (x = {}) => ({ ...STANDARD, rennen: RENNEN, laengster: 12, laengsterAm: '2027-01-05', zielzeit: 120, ...x });
const tag = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t, 12); };
const plus = (s, n) => { const d = tag(s); d.setDate(d.getDate() + n); return tagSchluessel(d); };
const lauf = (datum, km, mehr = {}) => ({ datum, km, minuten: Math.round(km * 7), gefuehl: 'gut', art: null, strecke: null, schulter: null, ...mehr });
const vor = (tage, km, mehr) => lauf(plus(HEUTE, -tage), km, mehr);
const heute = (laeufe, x) => empfehlung(e(x), laeufe, tag(HEUTE));
const arten = v => v.laeufe.map(l => l.art);

test('Nach ein paar Tagen Abstand kommt der lange Lauf, danach etwas Ruhigeres oder Zügiges', () => {
  assert.equal(arten(heute([vor(8, 12), vor(3, 6)]))[0], 'lang');
  assert.match(heute([vor(8, 12), vor(3, 6)]).satz, /8 Tage her/);
  assert.equal(arten(heute([vor(2, 12)]))[0], 'locker');
  assert.ok(!arten(heute([vor(2, 12)])).includes('lang'));
  const nah = x => empfehlung(e(), [lauf(plus('2027-03-01', -4), 12, x)], tag('2027-03-01'));
  assert.equal(arten(nah())[0], 'zuegig');                                       // zehn Wochen vor dem Rennen
  assert.equal(arten(empfehlung(e(), [lauf('2027-02-25', 12), lauf('2027-02-27', 6, { art: 'zuegig' })], tag('2027-03-01')))[0], 'locker');
  assert.equal(arten(heute([vor(4, 12)], { rennen: null }))[0], 'locker');       // ohne Rennen kein Zieltempo
});

test('Heute oder gestern gelaufen: nur kurz, und das steht auch da', () => {
  assert.deepEqual(arten(heute([vor(0, 5), vor(0, 3.5)])), ['kurz']);
  assert.match(heute([vor(0, 5), vor(0, 3.5)]).satz, /heute schon 8,5 km/);
  assert.equal(arten(heute([vor(1, 8)]))[0], 'kurz');
  assert.match(heute([vor(1, 8)]).satz, /^Gestern bist du 8 km/);
  assert.equal(arten(heute([vor(-1, 8)]))[0], 'lang');                           // ein Lauf in der Zukunft zählt nicht
});

test('War es zu viel oder lange her, wird es leichter', () => {
  const v = heute([vor(9, 12), vor(3, 8, { gefuehl: 'zuviel' })]);
  assert.equal(v.laeufe[0].art, 'locker'); assert.ok(v.laeufe.find(l => l.art === 'lang').km < 9);
  const w = heute([vor(20, 12)]);
  assert.equal(w.laeufe[0].art, 'locker'); assert.match(w.satz, /20 Tage her/); assert.ok(w.laeufe.every(l => l.km <= 9.6));
});

test('Ohne Angaben fängt die App vorsichtig an', () => {
  const v = empfehlung({ ...STANDARD }, [], tag(HEUTE));
  assert.equal(v.laeufe[0].art, 'locker'); assert.ok(v.laeufe.every(l => l.km <= 6.6));
  assert.equal(form({ ...STANDARD }, [], tag(HEUTE)).bekannt, false);
});

test('Leitplanke: nie mehr als 10 % über dem längsten Lauf, nie doppelt, immer mit Text', () => {
  for (const laengster of [null, 1.5, 3, 5, 8, 12, 16, 25]) for (const rennen of [null, RENNEN]) for (let t = 0; t < 150; t += 3) for (const laeufe of [[], [2], [5], [9], [3, 1], [20], [40]]) {
    const jetzt = tag(plus(HEUTE, t)), x = e({ laengster, rennen, laengsterAm: laengster && plus(HEUTE, t) }), l = laeufe.map((n, i) => lauf(plus(HEUTE, t - n), i ? 4 : laengster ?? 7));
    const v = empfehlung(x, l, jetzt), f = form(x, l, jetzt), wo = JSON.stringify({ laengster, rennen, t, laeufe, v });
    assert.ok(v.satz && !/undefined|NaN|null|99/.test(v.satz), wo);
    assert.ok(v.laeufe.length <= 3 && new Set(v.laeufe.map(y => y.km)).size === v.laeufe.length, wo);
    for (const y of v.laeufe) {
      assert.ok(y.km >= 1 && y.km <= f.basis * 1.1 + 1e-6 && y.km <= Math.max(GIPFEL, f.basis), wo);
      assert.ok(TITEL[y.art] && beschreibung(y, x) && !/undefined|NaN/.test(beschreibung(y, x)), wo);
      if (y.art === 'zuegig') assert.ok(y.tempoKm >= 1 && y.km >= y.tempoKm + 2, wo);
    }
  }
});

test('Vor dem Rennen werden die langen Läufe kürzer, davor führen sie bis auf 19 km', () => {
  // Einmal pro Woche der vorgeschlagene lange Lauf.
  const laeufe = []; let t = plus(HEUTE, 6);
  for (; t < plus(RENNEN, -21); t = plus(t, 7)) { const l = empfehlung(e(), laeufe, tag(t)).laeufe.find(x => x.art === 'lang'); assert.ok(l, t); laeufe.push(lauf(t, l.km)); }
  assert.ok(Math.max(...laeufe.map(l => l.km)) >= 18, laeufe.map(l => l.km).join());
  const am = n => empfehlung(e(), laeufe, tag(plus(RENNEN, -n)));
  assert.ok(am(15).laeufe[0].km <= 16 && am(9).laeufe[0].km <= 12);
  assert.ok(!arten(am(6)).includes('lang'));
  assert.deepEqual(am(2).laeufe, []); assert.deepEqual(am(0).laeufe, []); assert.match(am(0).satz, /Viel Erfolg/);
  assert.deepEqual(am(-2).laeufe, []); assert.deepEqual(arten(am(-5)), ['kurz']); assert.ok(!arten(am(-10)).includes('lang'));
});

test('Tempo und Dauer: aus der Zielzeit, mit eigenen Läufen genauer', () => {
  assert.equal(alsTempo(tempo(e()).ziel), '5:41');
  assert.deepEqual(tempo(e()).locker.map(alsTempo), ['6:10', '6:40']);
  assert.equal(tempo(e({ zielzeit: null })), null);
  assert.equal(dauer(10, e()), 70);
  assert.equal(dauer(10, e(), [vor(9, 10, { minuten: 60 }), vor(5, 10, { minuten: 60 }), vor(3, 10, { minuten: 90 })]), 60);
  assert.equal(alsTempo(359.7), '6:00');
});

test('Liegt der letzte lange Lauf länger zurück, wird erst dieselbe Länge wiederholt', () => {
  const lang = laeufe => heute(laeufe, { laengster: null }).laeufe.find(l => l.art === 'lang').km;
  assert.equal(lang([vor(19, 13.5), vor(5, 7)]), 13.5);
  assert.ok(lang([vor(8, 13.5), vor(5, 7)]) > 13.5);
});

test('Läufe ohne Zeit zählen für die Vorschläge, aber nicht fürs Tempo', () => {
  const ohne = vor(3, 10, { minuten: null });
  assert.equal(dauer(10, e(), [ohne]), 70);
  assert.equal(dauer(10, e(), [vor(5, 10, { minuten: 60 }), ohne, ohne, ohne, ohne, ohne]), 60);
  assert.equal(form(e({ laengster: null }), [ohne], tag(HEUTE)).basis, 10);
});

test('Läufe ausgeben und einlesen: hin und zurück gleich, nichts doppelt, Vorhandenes bleibt', () => {
  const z = pruefe({ einstellungen: { rennen: RENNEN, zielzeit: 120 }, laeufe: [vor(9, 8.53), vor(3, 5, { minuten: null }), vor(3, 1.2)] });
  const d = pruefeLaeufe(JSON.parse(JSON.stringify(laeufeDatei(z))));
  assert.deepEqual(d, { laeufe: z.laeufe, rennen: RENNEN, zielzeit: 120 });
  assert.deepEqual(fuegeLaeufeHinzu([], d.laeufe), { laeufe: z.laeufe, neu: 3 });
  assert.deepEqual(fuegeLaeufeHinzu(z.laeufe, d.laeufe), { laeufe: z.laeufe, neu: 0 });
  // Von Hand gerundet eingetragen: derselbe Lauf. Die eigene Zeit bleibt, die fehlende kommt dazu.
  const m = fuegeLaeufeHinzu([vor(9, 8.5, { minuten: 61 }), vor(3, 5, { minuten: null })], [vor(9, 8.53), vor(3, 5), vor(2, 5)]);
  assert.deepEqual([m.neu, m.laeufe.map(l => [l.km, l.minuten])], [1, [[8.5, 61], [5, 35], [5, 35]]]);
  assert.equal(fuegeLaeufeHinzu([vor(3, 5)], [vor(3, 5), vor(3, 5)]).neu, 1);              // zweimal dieselbe Runde am selben Tag
  for (const roh of [null, [], {}, { art: 'turnstunde-laeufe' }, { art: 'turnstunde-laeufe', laeufe: [{ datum: '<b>', km: 3 }] }, { version: 1, verlauf: [], laeufe: [vor(3, 5)] }]) assert.equal(pruefeLaeufe(roh), null);
});

test('Beine ruhen an Lauftagen und nach einem langen Lauf', () => {
  const r = (laeufe, v = null) => beineRuhen(e(), laeufe, v, tag(HEUTE));
  assert.equal(r([]), false);
  assert.equal(r([], { datum: HEUTE, km: 5 }), true); assert.equal(r([], { datum: plus(HEUTE, -1), km: 5 }), false);
  assert.equal(r([vor(0, 4)]), true); assert.equal(r([vor(1, 12)]), true);
  assert.equal(r([vor(1, 4)]), false); assert.equal(r([vor(2, 12)]), false);
});

test('Speicher: Läufe und der vorgemerkte Lauf werden geprüft, sie zählen fürs Sichern', () => {
  const z = pruefe({ laeufe: [lauf('2027-02-02', 7.129, { strecke: 'runde-1', art: 'lang' }), { datum: 'x', km: 5, minuten: 30 }, { datum: '2027-02-03', km: '<b>', minuten: 3 }, { ...lauf('2027-01-20', 8), gefuehl: '<b>', strecke: '"><b>', art: '<b>' }],
    einstellungen: { zielzeit: 9999, laengster: 'x', laengsterAm: '2027-01-11' }, vorgemerkt: { datum: '2027-02-04', km: 8.8, art: 'zuegig', tempoKm: 3, strecke: 'runde-1' } });
  assert.deepEqual(z.laeufe, [{ datum: '2027-01-20', km: 8, minuten: 56, gefuehl: null, art: null, strecke: null, schulter: null }, { datum: '2027-02-02', km: 7.13, minuten: 50, gefuehl: 'gut', art: 'lang', strecke: 'runde-1', schulter: null }]);
  assert.deepEqual([z.einstellungen.zielzeit, z.einstellungen.laengster, z.einstellungen.laengsterAm], [240, null, '2027-01-11']);
  assert.deepEqual(z.vorgemerkt, { datum: '2027-02-04', km: 8.8, art: 'zuegig', tempoKm: 3, strecke: 'runde-1' });
  assert.deepEqual(pruefe(JSON.parse(JSON.stringify(z))), z);
  for (const v of [null, 'x', { datum: 'x', km: 3 }, { datum: '2027-02-04', km: '<b>' }]) assert.equal(pruefe({ vorgemerkt: v }).vorgemerkt, null);
  assert.ok(sicherungFaellig(z, tag('2027-02-05')) && !sicherungFaellig(z, tag('2027-01-30')));
});

test('Ältere Speicherstände mit festen Lauftagen: Krafttage und Läufe bleiben, der Plan verschwindet', () => {
  const alt = { version: 1, eingerichtet: true, einstellungen: { proWoche: 2, krafttage: null, lauftage: [1, 3, 6], langerLauf: 6, laufStart: '2026-12-24', laengster: 13.5, laufZeit: '17:30' }, laeufe: [{ datum: '2026-12-27', km: 9, minuten: 60, gefuehl: 'gut' }], verlauf: [] };
  const z = pruefe(alt);
  assert.deepEqual(z.einstellungen.krafttage, vorschlagTage({ proWoche: 2, lauftage: [1, 3, 6], langerLauf: 6 }));
  assert.ok(!z.einstellungen.krafttage.some(t => [1, 3, 6].includes(t)));
  assert.deepEqual([z.einstellungen.laengster, z.einstellungen.laengsterAm, z.laeufe.length], [13.5, '2026-12-24', 1]);
  for (const weg of ['lauftage', 'langerLauf', 'laufStart', 'laufZeit']) assert.ok(!(weg in z.einstellungen), weg);
  assert.deepEqual(pruefe({ ...alt, einstellungen: { ...alt.einstellungen, krafttage: [2, 5] } }).einstellungen.krafttage, [2, 5]);
  assert.equal(pruefe({ einstellungen: { proWoche: 2 } }).einstellungen.krafttage, null);
});

test('Nach drei langen Läufen kommt eine leichtere Woche, danach geht es weiter', () => {
  const lang = laeufe => { const v = heute(laeufe, { laengster: null }); return [v.laeufe.find(l => l.art === 'lang').km, /leichtere Woche/.test(v.satz)]; };
  assert.deepEqual(lang([vor(21, 11), vor(14, 11.5), vor(7, 12)]), [9, true]);
  const danach = lang([vor(28, 11), vor(21, 11.5), vor(14, 12), vor(7, 9, { art: 'lang' })]);
  assert.equal(danach[1], false); assert.ok(danach[0] > 12);
  assert.equal(lang([vor(14, 11.5), vor(7, 12)])[1], false);
  // Kurz vor dem längsten Lauf wird nicht mehr zurückgenommen.
  const nah = empfehlung(e({ laengster: null }), [28, 21, 14, 7].map(n => lauf(plus('2027-04-10', -n), 15)), tag('2027-04-10'));
  assert.ok(!/leichtere Woche/.test(nah.satz));
});

test('Zweimal pro Woche laufen: Tempo zwei Tage nach dem langen Lauf, höchstens jede zweite Woche', () => {
  const am = '2027-03-02', x = (...l) => arten(empfehlung(e({ laengster: null }), l.map(([n, km, m]) => lauf(plus(am, -n), km, m)), tag(am)))[0];
  assert.equal(x([2, 12], [7, 6], [9, 12], [14, 6]), 'zuegig');
  assert.equal(x([2, 12], [7, 6, { art: 'zuegig' }], [9, 12], [14, 6]), 'locker');
  assert.equal(x([2, 12], [4, 5], [6, 5], [9, 12], [11, 6]), 'locker');        // wer öfter läuft, hat bessere Tage dafür
  assert.equal(x([2, 18], [7, 6], [9, 17], [14, 6]), 'locker');                // nach sehr langen Läufen lieber Erholung
  assert.equal(x([1, 12], [7, 6]), 'kurz');
});

test('Prognose aus den drei schnellsten Läufen ab 8 km, sonst keine', () => {
  const l = [vor(50, 10, { minuten: 60 }), vor(20, 10, { minuten: 62 }), vor(8, 12, { minuten: 74 }), vor(3, 10, { minuten: 80 })];
  const p = prognose(l, tag(HEUTE));
  assert.ok(Math.abs(p.von - 60 * 2.10975 ** 1.06) < 1.5 && p.bis >= p.von && p.bis < 145, JSON.stringify(p));
  assert.equal(prognose(l.slice(0, 2), tag(HEUTE)), null);
  assert.equal(prognose([vor(70, 10), vor(20, 7), vor(3, 10, { minuten: null }), vor(4, 10), vor(5, 10)], tag(HEUTE)), null);
});

test('Schulter beim Laufen: 0 zählt als Angabe, Unsinn nicht, beim Einlesen wird nur ergänzt', () => {
  const z = pruefe({ laeufe: [vor(5, 8, { schulter: 0 }), vor(3, 8, { schulter: 14 }), vor(2, 8, { schulter: 'x' })] });
  assert.deepEqual(z.laeufe.map(l => l.schulter), [0, 10, null]);
  assert.deepEqual(pruefeLaeufe(laeufeDatei(z)).laeufe, z.laeufe);
  const m = fuegeLaeufeHinzu([vor(5, 8, { schulter: 0 }), vor(3, 8)], [vor(5, 8, { schulter: 6 }), vor(3, 8, { schulter: 4 })]);
  assert.deepEqual(m.laeufe.map(l => l.schulter), [0, 4]);
});
