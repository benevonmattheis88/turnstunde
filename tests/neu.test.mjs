import test from 'node:test';
import assert from 'node:assert/strict';
import { UEBUNGEN, ERSATZ, NACKENPAUSE } from '../js/uebungen.js';
import * as P from '../js/plan.js';
import { pruefe, sicherungFaellig, merkeBeschwerde, beschwerdeHeute } from '../js/speicher.js';
import { woche, tagSchluessel } from '../js/kalender.js';

const e = (x = {}) => ({ ...P.STANDARD, ...x });
const lauf = { rennen: '2027-05-09' };        // ein Sonntag
const am = n => new Date(2027, 4, 9 + n, 18);
const plan = (x, n, verlauf = []) => P.baueTraining({ einstellungen: e({ ...lauf, ...x }), staende: {}, verlauf, jetzt: am(n) });
const saetze = t => Object.fromEntries(t.uebungen.map(u => [u.id, u.saetze]));
const satz = (ziel, geschafft, reserve = 1) => ({ ziel, geschafft, reserve, schmerz: false });

test('Halbmarathon: Phasen davor und danach', () => {
  const art = n => P.laufphase(e(lauf), am(n))?.art ?? null;
  assert.deepEqual([-15, -14, -8, -7, -3, -2, -1, 0, 1, 3, 4, 7, 8, 14, 15].map(art),
    [null, 'kuerzer', 'kuerzer', 'kurz', 'kurz', 'ruhe', 'ruhe', 'heute', 'erholung', 'erholung', 'wiederda', 'wiederda', 'aufbau', 'aufbau', null]);
  assert.equal(P.laufphase(e(), am(0)), null);
  // Über die Zeitumstellung am 28. März 2027 hinweg
  assert.equal(P.tageBis('2027-04-04', new Date(2027, 2, 20, 23, 30)), 15);
});

test('Halbmarathon: kürzer, ohne Beine, danach wie vorher', () => {
  const beine = t => t.uebungen.some(u => UEBUNGEN[u.id].gruppe === 'beine');
  for (const minuten of [10, 15, 20, 30]) for (const schulter of [true, false]) for (let n = -14; n <= 14; n++) {
    const t = plan({ minuten, schulter, beine: 'normal' }, n), h = P.laufphase(e(lauf), am(n)).hoechstens;
    assert.ok(t.dauer / 60 <= Math.min(minuten, h) + 0.5 && t.uebungen.length >= 2, `${minuten} min, Tag ${n}`);
    assert.ok(!beine(t), `Beine an Tag ${n}`);
  }
  const mi = -18;                                    // Mittwoch, weit genug vom langen Lauf weg
  assert.ok(beine(plan({ beine: 'normal' }, mi)));
  assert.ok(plan({}, mi).dauer / 60 > 17);
});

test('Halbmarathon: Ziele steigen nicht, sinken aber weiter', () => {
  const a = { ...P.startStand('rudern'), getestet: true, ziel: 12 };
  assert.equal(P.steigere('rudern', a, [satz(12, 12, 3)], am(-5), true).richtung, 'gleich');
  assert.equal(P.steigere('rudern', a, [satz(12, 12, 3)], am(-5)).stand.ziel, 14);
  assert.equal(P.steigere('rudern', a, [satz(12, 10)], am(-5), true).stand.ziel, 10);
});

test('Halbmarathon im Kalender: Pause, kürzere Termine, am Tag selbst nichts', () => {
  const x = e({ ...lauf, minuten: 30 }), kraft = [0, 4];
  const w = woche(x, kraft, new Date(2027, 4, 3, 8), null, t => { const p = P.laufphase(x, t); return p?.pause ? 0 : Math.min(x.minuten, p?.hoechstens ?? 99); });
  assert.deepEqual(w.termine.map(t => `${tagSchluessel(t.start).slice(5)} ${t.minuten}`), ['05-03 10']);
});

test('Schulterheben steht mit Schwerpunkt in beiden Trainings', () => {
  for (const minuten of [15, 20, 30]) for (const verlauf of [[], [{ datum: am(-40).toISOString(), typ: 'A', uebungen: [] }]])
    assert.ok(saetze(P.baueTraining({ einstellungen: e({ schulter: true, minuten }), staende: {}, verlauf, jetzt: am(-38) })).schulterheben >= 2, `${minuten} min`);
});

test('Neue Übungen kommen im Plan vor', () => {
  const b = [{ datum: am(-40).toISOString(), typ: 'A', uebungen: [] }], t = x => saetze(P.baueTraining({ einstellungen: e(x), staende: {}, verlauf: b, jetzt: am(-38) }));
  assert.ok(t({}).engliegestuetz && t({}).seitstuetz);
  assert.ok(t({ schulter: true, minuten: 30 }).engliegestuetz);
  assert.ok(!t({ schulter: true, minuten: 30 }).seitstuetz);      // stützt auf der Schulter, deshalb nur auf Wunsch
});

test('Seitstütz zählt beide Seiten und den Wechsel', () => {
  const s = P.startStand('seitstuetz');
  assert.equal(P.satzSekunden('seitstuetz', s), 2 * s.ziel + P.WECHSEL);
  assert.equal(P.satzSekunden('plank', P.startStand('plank')), 20);
});

test('Tausch: nur Passendes, höchstens vier Sätze, Kette und Rückweg', () => {
  for (const [von, zu] of Object.entries(ERSATZ)) for (const x of [von, ...zu]) assert.ok(UEBUNGEN[x], x);
  assert.deepEqual(Object.keys(ERSATZ).sort(), Object.keys(UEBUNGEN).sort());
  let t = P.tausche({}, 'plank', 'kaefer');
  assert.equal(P.getauscht('plank', e({ tausch: t })), 'kaefer');
  t = P.tausche(t, 'kaefer', 'seitstuetz');
  assert.equal(P.getauscht('plank', e({ tausch: t })), 'seitstuetz');
  t = P.tausche(t, 'seitstuetz', 'plank');           // zurück zum Anfang, kein Kreis
  assert.deepEqual(['plank', 'kaefer', 'seitstuetz'].map(x => P.getauscht(x, e({ tausch: t }))), ['plank', 'plank', 'plank']);
  assert.deepEqual(P.tausche(t, 'kaefer', null), { seitstuetz: 'plank' });
  const s = saetze(P.baueTraining({ einstellungen: e({ minuten: 30, tausch: { reverseflys: 'rudern' } }), staende: {}, verlauf: [], jetzt: am(-38) }));
  assert.ok(!s.reverseflys && s.rudern === 4, JSON.stringify(s));
  // Mit Schwerpunkt Schulter gilt ein Tausch zu Übungen über Kopf nicht mehr
  assert.equal(P.getauscht('schraegheben', e({ schulter: true, tausch: { schraegheben: 'schulterdruecken' } })), 'schraegheben');
});

test('Jeder einzelne Tausch ergibt weiter ein volles Training', () => {
  for (const schulter of [true, false]) for (const von of Object.keys(ERSATZ)) for (const zu of P.ersatzFuer(von, e({ schulter }))) for (const minuten of [10, 20, 30]) {
    const t = P.baueTraining({ einstellungen: e({ schulter, minuten, tausch: { [von]: zu } }), staende: {}, verlauf: [], jetzt: am(-38) });
    assert.ok(t.dauer / 60 >= minuten - 4 && t.dauer / 60 <= minuten + 0.5, `${von} → ${zu}, ${minuten} min: ${(t.dauer / 60).toFixed(1)}`);
    assert.ok(t.uebungen.every(u => u.saetze <= 4 && u.id !== von));
  }
});

test('Fortschritt: Stufe plus Anteil, nie über die nächste Stufe hinaus', () => {
  const v = (stufe, geschafft) => ({ datum: am(0).toISOString(), uebungen: [{ id: 'rudern', stufe, geschafft }] });
  assert.deepEqual(P.kurve('rudern', [v(0, [10, 9]), v(0, [13, 15]), v(0, [22]), v(1, [4]), v(1, [])]).map(p => p.wert), [0, 1, 1, 1]);
  assert.deepEqual(P.kurve('curls', [v(0, [10])]), []);
});

test('Sicherung: erst nach zwei Wochen, dann alle vier, „Später“ gilt', () => {
  const tr = n => ({ datum: am(n).toISOString() }), z = (verlauf, x = {}) => ({ verlauf, laeufe: [], gesichert: null, spaeter: null, ...x });
  assert.equal(sicherungFaellig(z([]), am(0)), false);
  assert.equal(sicherungFaellig(z([tr(-10), tr(-3)]), am(0)), false);
  assert.equal(sicherungFaellig(z([tr(-15), tr(-3)]), am(0)), true);
  assert.equal(sicherungFaellig(z([tr(-15), tr(-3)], { spaeter: am(3).toISOString() }), am(0)), false);
  const g = { gesichert: am(-29).toISOString() };
  assert.equal(sicherungFaellig(z([tr(-40), tr(-30)], g), am(0)), false);      // nichts Neues dazugekommen
  assert.equal(sicherungFaellig(z([tr(-40), tr(-20), tr(-3)], g), am(0)), true);
  assert.equal(sicherungFaellig(z([tr(-20), tr(-3)], { gesichert: am(-27).toISOString() }), am(0)), false);
});

test('Beschwerden: ein Wert je Tag, sofort gemerkt, der letzte gilt', () => {
  const z = { beschwerden: [{ datum: am(-1).toISOString(), wert: 3 }] };
  assert.equal(beschwerdeHeute(z, am(0)), null);
  merkeBeschwerde(z, 8, am(0)); merkeBeschwerde(z, 7, am(0));
  assert.deepEqual(z.beschwerden.map(b => b.wert), [3, 7]); assert.equal(beschwerdeHeute(z, am(0)), 7);
  assert.equal(beschwerdeHeute(z, am(1)), null);
});

test('Gespeichertes: Neues bleibt erhalten, Unsinn fliegt raus, alte Stände laufen weiter', () => {
  const p = pruefe({ einstellungen: { rennen: '2027-05-09', tausch: { plank: 'kaefer', rudern: 'curls', x: 'plank', constructor: 'plank' } }, gesichert: am(0).toISOString(), spaeter: 'x' });
  assert.equal(p.einstellungen.rennen, '2027-05-09');
  assert.deepEqual(p.einstellungen.tausch, { plank: 'kaefer' });
  assert.equal(p.gesichert, am(0).toISOString()); assert.equal(p.spaeter, null);
  const alt = pruefe({ version: 1, eingerichtet: true, einstellungen: { proWoche: 2 }, verlauf: [] });
  assert.deepEqual([alt.einstellungen.rennen, alt.einstellungen.tausch, alt.gesichert], [null, {}, null]);
});

test('Nackenpause dauert drei Minuten', () => {
  assert.equal(NACKENPAUSE.reduce((a, x) => a + x.s, 0), 180);
  assert.ok(NACKENPAUSE.every(x => x.art === 'aufwaermen' && x.name && x.text));
});
