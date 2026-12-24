import test from 'node:test';
import assert from 'node:assert/strict';
import { laufplan, abgleich, tempo, alsTempo, dauer, GIPFEL } from '../js/laufplan.js';
import { STANDARD } from '../js/plan.js';
import { pruefe, sicherungFaellig } from '../js/speicher.js';
import { woche, packe, packeAus, kalenderdatei, tagSchluessel } from '../js/kalender.js';

// Erfundene Angaben: Rennen an einem Sonntag, Start 17 Wochen vorher.
const RENNEN = '2027-05-09', START = '2027-01-11';
const e = (x = {}) => ({ ...STANDARD, rennen: RENNEN, lauftage: [1, 3, 6], langerLauf: 6, laengster: 12, zielzeit: 120, laufStart: START, ...x });
const tag = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t, 12); };
const plus = (s, n) => { const d = tag(s); d.setDate(d.getDate() + n); return tagSchluessel(d); };
const lauf = (datum, km, gefuehl = 'gut') => ({ datum, km, minuten: Math.round(km * 7), gefuehl });

test('Laufplan: lückenlose Wochen bis zum Rennen, längster Lauf drei Wochen vorher', () => {
  const { wochen, aktuell, tage } = laufplan(e(), [], tag(START));
  assert.deepEqual([wochen.length, aktuell, tage], [17, 0, 118]);
  wochen.forEach((w, i) => assert.equal(w.montag, plus(START, 7 * i)));       // auch über die Zeitumstellung
  assert.equal(wochen.at(-4).lang, GIPFEL);
  assert.deepEqual(wochen.slice(-3).map(w => w.art), ['kuerzer', 'kuerzer', 'rennen']);
  assert.ok(wochen.at(-3).lang < GIPFEL && wochen.at(-2).lang < wochen.at(-3).lang);
  assert.equal(wochen.at(-1).laeufe.at(-1).tag, RENNEN);
});

test('Laufplan: kein Lauf wird mehr als 10 % länger als der längste der 30 Tage davor', () => {
  for (const laengster of [null, 5, 8, 12, 16, 25]) for (const lauftage of [[6], [1, 6], [1, 3, 6], [0, 2, 4, 5], [0, 1, 2, 3, 4, 5, 6]]) for (let ab = 0; ab < 118; ab += 9) {
    const start = plus(START, ab), p = laufplan(e({ laengster, lauftage, langerLauf: lauftage.at(-1), laufStart: start }), [], tag(start));
    const alle = p.wochen.flatMap(w => w.laeufe).filter(l => l.art !== 'rennen');
    for (const l of alle) {
      assert.ok(l.tag >= start && l.km >= 4 && l.km <= GIPFEL && Number.isInteger(l.km * 2), JSON.stringify(l));
      const davor = alle.filter(x => x.tag < l.tag && x.tag >= plus(l.tag, -30)).map(x => x.km);
      if (l.art === 'lang' && davor.length && l.km > 5) assert.ok(l.km <= Math.max(...davor, 0.8 * (laengster ?? 10)) * 1.1 + 0.01, `${laengster} ab ${start}: ${l.km} am ${l.tag}, davor ${Math.max(...davor)}`);
    }
    for (const w of p.wochen) assert.equal(new Set(w.laeufe.map(l => l.tag)).size, w.laeufe.length);
  }
});

test('Laufplan: die letzten beiden Tage vor dem Rennen sind frei', () => {
  for (const rennen of ['2027-05-05', '2027-05-08', RENNEN]) {
    const w = laufplan(e({ rennen, lauftage: [0, 1, 2, 3, 4, 5, 6] }), [], tag(START)).wochen.at(-1);
    assert.equal(w.laeufe.at(-1).art, 'rennen');
    assert.ok(w.laeufe.slice(0, -1).every(l => l.tag < plus(rennen, -2)), rennen);
  }
});

test('Laufplan: passt sich an das an, was wirklich gelaufen wurde', () => {
  const heute = tag('2027-02-01'), plan = laeufe => laufplan(e(), laeufe, heute).wochen[3];
  const brav = plan([lauf('2027-01-17', 9.5), lauf('2027-01-24', 10.5), lauf('2027-01-31', 11.5)]);
  assert.ok(brav.lang > 11.5 && brav.lang <= 12.65, String(brav.lang));
  const pause = plan([lauf('2027-01-17', 9.5)]);
  assert.ok(pause.lang < brav.lang);                                            // zwei Wochen ausgefallen: langsamer weiter
  const schwer = plan([lauf('2027-01-24', 10.5), lauf('2027-01-31', 11.5, 'zuviel')]);
  assert.deepEqual([schwer.art, schwer.zuviel, schwer.lang], ['leicht', true, 8]);
  assert.ok(schwer.laeufe.every(l => l.art !== 'zuegig'));
  // Ein Eintrag ändert die laufende Woche nicht mehr
  assert.equal(plan([lauf('2027-01-24', 10.5), lauf('2027-01-31', 11.5), lauf('2027-02-01', 6)]).lang, plan([lauf('2027-01-24', 10.5), lauf('2027-01-31', 11.5)]).lang);
});

test('Laufplan: ohne Datum, ohne Lauftage oder nach dem Rennen gibt es keinen', () => {
  assert.equal(laufplan(e({ rennen: null }), [], tag(START)), null);
  assert.equal(laufplan(e({ lauftage: [], langerLauf: null }), [], tag(START)), null);
  assert.equal(laufplan(e(), [], tag('2027-05-10')), null);
  assert.equal(laufplan(e(), [], tag(RENNEN)).aktuell, 16);
  assert.equal(laufplan(e({ laufStart: null }), [], tag('2027-05-04')).wochen.length, 1);
});

test('Tempo: aus der Zielzeit, locker ist langsamer', () => {
  assert.equal(alsTempo(tempo(e()).ziel), '5:41');
  assert.deepEqual(tempo(e()).locker.map(alsTempo), ['6:10', '6:40']);
  assert.equal(tempo(e({ zielzeit: null })), null);
  assert.equal(dauer(10, e()), 70);
  assert.equal(alsTempo(359.7), '6:00');
});

test('Abgleich: gleicher Tag zuerst, dann ähnliche Länge, zwei Läufe an einem Tag zählen zusammen', () => {
  const w = laufplan(e(), [], tag('2027-01-18')).wochen[1], [di, , so] = w.laeufe;
  const a = abgleich(w, [lauf(di.tag, 3.8), lauf(di.tag, 1.2), lauf(plus(so.tag, -1), so.km)]);
  assert.equal(a.plan[0].gelaufen.km, 5);
  assert.equal(a.plan[1].gelaufen, null);
  assert.equal(a.plan[2].gelaufen.km, so.km);                                    // Samstag statt Sonntag
  const b = abgleich(w, [lauf(plus(di.tag, 1), 2), lauf(plus(w.montag, 7), 9)]);
  assert.ok(b.plan.every(l => !l.gelaufen) && b.dazu.length === 1);              // zu kurz, und nächste Woche zählt nicht
});

test('Kalender: Läufe aus dem Plan mit Kilometern, hin und zurück gleich', () => {
  const p = laufplan(e(), [], tag('2027-01-18')), alle = p.wochen.flatMap(w => w.laeufe);
  const fuer = t => alle.filter(l => l.tag === tagSchluessel(t)).map(l => ({ art: l.art === 'locker' ? 'lauf' : l.art, km: l.km, minuten: dauer(l.km, e()) }));
  const w = woche(e({ langZeit: '09:00' }), [0], tag('2027-01-18'), null, () => 20, fuer);
  assert.deepEqual(w.termine.map(t => t.art), ['kraft', 'lauf', 'zuegig', 'lang']);
  assert.equal(w.termine.at(-1).start.getHours(), 9);
  assert.deepEqual(packeAus(packe(w.termine, 30)), { erinnerung: 30, termine: w.termine });
  const text = kalenderdatei(w.termine, 30, tag(START));
  assert.match(text, /SUMMARY:Langer Lauf\\, 10\\?,?\d* km/);
  assert.match(text, /SUMMARY:Zügiger Lauf\\, 5 km/);
  assert.ok(text.includes('UID:lauf-2027-01-21@turnstunde'));
});

test('Speicher: Läufe werden geprüft und sortiert, sie zählen fürs Sichern', () => {
  const z = pruefe({ laeufe: [lauf('2027-02-02', 7.129), { datum: 'x', km: 5, minuten: 30 }, { datum: '2027-02-03', km: '<b>', minuten: 3 }, { ...lauf('2027-01-20', 8), gefuehl: '<b>' }],
    einstellungen: { zielzeit: 9999, laengster: 'x', laufStart: '2027-01-11' } });
  assert.deepEqual(z.laeufe, [{ datum: '2027-01-20', km: 8, minuten: 56, gefuehl: 'gut' }, { datum: '2027-02-02', km: 7.13, minuten: 50, gefuehl: 'gut' }]);
  assert.deepEqual([z.einstellungen.zielzeit, z.einstellungen.laengster, z.einstellungen.laufStart], [240, null, '2027-01-11']);
  assert.deepEqual(pruefe({}).laeufe, []);
  assert.ok(sicherungFaellig(z, tag('2027-02-05')) && !sicherungFaellig(z, tag('2027-01-30')));
});
