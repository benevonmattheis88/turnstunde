import test from 'node:test';
import assert from 'node:assert/strict';
import { UEBUNGEN, rucksack } from '../js/uebungen.js';
import * as P from '../js/plan.js';

const e = (x = {}) => ({ ...P.STANDARD, ...x });
const MO = new Date(2027, 0, 4, 18), MI = new Date(2027, 0, 6, 18), SO = new Date(2027, 0, 10, 18);
const satz = (ziel, geschafft, reserve = 1, schmerz = false) => ({ ziel, geschafft, reserve, schmerz });
const zaehle = t => Object.fromEntries(t.uebungen.map(u => [u.id, u.saetze]));

test('Katalog ist vollständig', () => {
  for (const [id, u] of Object.entries(UEBUNGEN)) {
    assert.ok(u.start < u.stufen.length, id);
    for (const s of u.stufen) {
      assert.ok(s.min < s.max && s.geraet && s.name, id);
      if (!u.zeit) assert.ok(s.takt.length >= 2, id);
    }
  }
});

test('Dauer bleibt für jede Einstellung im Rahmen', () => {
  for (const minuten of [10, 15, 20, 30]) for (const schulter of [true, false]) for (const beine of ['aus', 'wenig', 'normal'])
    for (const verlauf of [[], [{ datum: MO.toISOString(), typ: 'A', uebungen: [] }]]) {
      const t = P.baueTraining({ einstellungen: e({ minuten, schulter, beine }), staende: {}, verlauf, jetzt: MI });
      const min = t.dauer / 60;
      assert.ok(min <= minuten + 0.5 && min >= minuten - 3, `${minuten} min, Schulter ${schulter}, Beine ${beine}: ${min.toFixed(1)}`);
    }
});

test('Schulterschwerpunkt lässt Überkopfdrücken und Sit-ups weg', () => {
  for (const verlauf of [[], [{ datum: MO.toISOString(), typ: 'A', uebungen: [] }]]) {
    const z = zaehle(P.baueTraining({ einstellungen: e({ schulter: true, minuten: 30 }), staende: {}, verlauf, jetzt: MI }));
    assert.ok(!z.schulterdruecken && !z.situps);
    assert.ok(z.rudern >= 2 && z.reverseflys >= 1);
  }
});

test('20 Minuten: je drei Sätze für Brust und Rücken', () => {
  const t = P.baueTraining({ einstellungen: e({ beine: 'aus' }), staende: {}, verlauf: [], jetzt: MI });
  const z = zaehle(t);
  assert.ok(z.liegestuetz >= 3 && z.rudern >= 3, JSON.stringify(z));
});

test('A und B wechseln sich ab', () => {
  assert.equal(P.naechsterTyp([]), 'A');
  assert.equal(P.naechsterTyp([{ typ: 'A' }]), 'B');
  assert.equal(P.naechsterTyp([{ typ: 'A' }, { typ: 'B' }]), 'A');
});

test('Beine: nicht, wenn sie wegen eines Laufs ruhen, bei „wenig“ einmal pro Woche', () => {
  assert.equal(P.beineErlaubt(e(), MI, [], true), false);
  assert.equal(P.beineErlaubt(e(), MI, []), true);
  const beine = ruhen => P.baueTraining({ einstellungen: e({ minuten: 30, beine: 'normal' }), staende: {}, verlauf: [], jetzt: MI, beineRuhen: ruhen }).uebungen.some(u => u.id === 'kniebeuge');
  assert.deepEqual([beine(false), beine(true)], [true, false]);
  const war = [{ datum: MO.toISOString(), typ: 'A', uebungen: [{ id: 'kniebeuge' }] }];
  assert.equal(P.beineErlaubt(e(), MI, war), false);
  assert.equal(P.beineErlaubt(e({ beine: 'normal' }), MI, war), true);
  assert.equal(P.beineErlaubt(e({ beine: 'aus' }), MI, []), false);
});

test('Wochentage: nicht am Lauftag, mit Abstand', () => {
  const t = P.vorschlagTage({ proWoche: 2, lauftage: [1, 3, 6], langerLauf: 6 });
  assert.equal(t.length, 2);
  assert.ok(!t.some(x => [1, 3, 6].includes(x)), t.join());
  assert.ok(t[1] - t[0] >= 2);
  assert.equal(P.vorschlagTage(e({ proWoche: 3 })).length, 3);
  assert.equal(P.vorschlagTage(e({ proWoche: 1 })).length, 1);
});

test('Steigerung: mehr, gleich, weniger', () => {
  const a = { ...P.startStand('liegestuetz'), getestet: true, ziel: 10 };
  assert.equal(P.steigere('liegestuetz', a, [satz(10, 10), satz(10, 10)]).stand.ziel, 11);
  assert.equal(P.steigere('liegestuetz', a, [satz(10, 10, 3), satz(10, 10, 3)]).stand.ziel, 12);
  assert.equal(P.steigere('liegestuetz', a, [satz(10, 10, 1), satz(10, 10, 0)]).richtung, 'gleich');
  assert.equal(P.steigere('liegestuetz', a, [satz(10, 9), satz(10, 8)]).stand.ziel, 9);
});

test('Steigerung: Stufe rauf an der Obergrenze, höchste Stufe bleibt', () => {
  const stufen = UEBUNGEN.rudern.stufen, oben = stufen.length - 1;
  const r = P.steigere('rudern', { ...P.startStand('rudern'), getestet: true, ziel: stufen[0].max }, [satz(stufen[0].max, stufen[0].max)]);
  assert.deepEqual([r.stand.stufe, r.stand.ziel, r.richtung], [1, stufen[1].min, 'rauf']);
  const h = { ...P.startStand('rudern'), getestet: true, stufe: oben, ziel: stufen[oben].max };
  assert.equal(P.steigere('rudern', h, [satz(h.ziel, h.ziel)]).stand.stufe, oben);
});

test('Tiefe Schultermuskeln und Bizeps kommen mit Schwerpunkt jede Woche dran', () => {
  for (const minuten of [20, 30]) {
    const anteil = typ => zaehle(P.baueTraining({ einstellungen: e({ minuten, schulter: true, beine: 'aus' }), staende: {}, verlauf: [{ datum: MO.toISOString(), typ, uebungen: [] }], jetzt: MI }));
    const a = anteil('B'), b = anteil('A');
    assert.ok(a.curls >= 1 && b.aussenrotation >= 1, JSON.stringify([a, b]));
  }
});

test('Test legt den Startwert fest', () => {
  const a = P.startStand('liegestuetz');
  assert.equal(P.steigere('liegestuetz', a, [satz(8, 12)]).stand.ziel, 12);
  assert.equal(P.steigere('liegestuetz', a, [satz(8, 19)]).stand.stufe, 2);
  assert.equal(P.steigere('liegestuetz', a, [satz(8, 3)]).stand.stufe, 0);
});

test('Rucksack: selten umpacken, dafür mehr Pause, und alles steht beim Bereitlegen', () => {
  const st = (id, stufe) => [id, { ...P.startStand(id), getestet: true, stufe, ziel: UEBUNGEN[id].stufen[stufe].min }];
  const staende = Object.fromEntries([st('rudern', 6), st('liegestuetz', 7), st('schulterheben', 5), st('curls', 3), st('reverseflys', 3), st('plank', 3)]);
  const t = P.baueTraining({ einstellungen: e({ minuten: 20, schulter: true, beine: 'aus' }), staende, verlauf: [], jetzt: MI });
  let drin = null, gewechselt = 0;
  t.schritte.forEach((s, i) => {
    if (s.art !== 'satz') return;
    const kg = rucksack(UEBUNGEN[s.id].stufen[s.stufe]), pause = t.schritte[i - 1];
    if (kg === null || kg === drin) return assert.ok(!pause?.umpacken);
    if (drin !== null) { gewechselt++; assert.deepEqual([pause.umpacken, pause.s], [kg, P.PAUSE + P.UMPACKEN]); }
    drin = kg;
  });
  assert.ok(gewechselt >= 1 && gewechselt <= 3, String(gewechselt));
  assert.ok(t.dauer <= 20.5 * 60, String(t.dauer));
  const kilos = new Set(t.uebungen.map(u => rucksack(UEBUNGEN[u.id].stufen[u.stufe])).filter(Boolean));
  assert.ok(kilos.size <= 3 && t.uebungen.some(u => u.nebenbei === 'umpacken'), JSON.stringify(t.uebungen));
  const liste = P.bereitlegen(t);
  assert.match(liste[0], /^Rucksack mit \d+ kg, später /); assert.ok(liste.includes('Matte') && new Set(liste).size === liste.length, liste.join());
  assert.ok(!P.bereitlegen(P.baueTraining({ einstellungen: e(), staende: {}, verlauf: [], jetzt: MI })).some(x => x.includes('Rucksack')));
});

test('Ohne Rückmeldung wird nichts schwerer', () => {
  const a = { ...P.startStand('liegestuetz'), getestet: true, ziel: 10 }, offen = (z, g) => ({ ...satz(z, g, null), automatisch: true });
  const r = P.steigere('liegestuetz', a, [offen(10, 10), offen(10, 10)]);
  assert.equal(r.richtung, 'gleich'); assert.match(r.grund, /Rückmeldung/);
  assert.equal(P.steigere('liegestuetz', a, [offen(10, 10), satz(10, 10, 3)]).stand.ziel, 12);      // eine Antwort je Übung reicht
  assert.equal(P.steigere('liegestuetz', a, [offen(10, 10), satz(10, 12, null)]).stand.ziel, 11);   // mehr geschafft als verlangt
  assert.equal(P.steigere('liegestuetz', a, [offen(10, 10), { ...satz(10, 7, null) }]).stand.ziel, 9);
  // Ein Testsatz, der einfach durchlief, sagt nichts. Er kommt noch einmal.
  const t = P.steigere('liegestuetz', P.startStand('liegestuetz'), [offen(8, 20)]).stand;
  assert.deepEqual([t.getestet, t.stufe, t.ziel], [false, 1, 8]);
  assert.equal(P.steigere('liegestuetz', P.startStand('liegestuetz'), [{ ...offen(8, 20), reserve: 1 }]).stand.stufe, 2);
});

test('Test bei Übungen zum Halten kann eine Stufe überspringen', () => {
  const s = UEBUNGEN.plank.stufen[0], a = P.startStand('plank');
  assert.equal(P.steigere('plank', a, [satz(a.ziel, s.max + P.TEST_MAX_ZEIT)]).stand.stufe, 1);
  assert.equal(P.steigere('plank', a, [satz(a.ziel, 30)]).stand.ziel, 30);
});

test('Schmerz: leichter, auf der untersten Stufe zwei Wochen Pause', () => {
  const a = { ...P.startStand('reverseflys'), stufe: 1, ziel: 10, getestet: true };
  const r = P.steigere('reverseflys', a, [satz(10, 10, 1, true)], MO);
  assert.equal(r.stand.stufe, 0);
  const r2 = P.steigere('reverseflys', r.stand, [satz(10, 10, 1, true)], MO);
  assert.ok(new Date(r2.stand.ruheBis) > SO);
  const t = P.baueTraining({ einstellungen: e({ schulter: true }), staende: { reverseflys: r2.stand }, verlauf: [], jetzt: MI });
  assert.ok(!zaehle(t).reverseflys);
});

test('Zweimal unter dem Minimum: Stufe runter', () => {
  let s = { ...P.startStand('liegestuetz'), stufe: 3, ziel: 6, getestet: true };
  s = P.steigere('liegestuetz', s, [satz(6, 3), satz(6, 3)]).stand;
  assert.equal(s.stufe, 3);
  s = P.steigere('liegestuetz', s, [satz(6, 3), satz(6, 3)]).stand;
  assert.equal(s.stufe, 2);
});

test('Schmerzverlauf erkennt Besserung und Stillstand', () => {
  const tag = n => new Date(2027, 0, 4 + n).toISOString();
  const reihe = (...w) => w.map((wert, i) => ({ datum: tag(i * 4), wert }));
  const am = n => new Date(2027, 0, 4 + n, 20);
  assert.equal(P.schmerzVerlauf(reihe(5, 5), am(8)).art, 'sammeln');
  assert.equal(P.schmerzVerlauf(reihe(6, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2), am(40)).art, 'besser');
  assert.equal(P.schmerzVerlauf(reihe(5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5), am(44)).art, 'gleich');
  assert.equal(P.schmerzVerlauf(reihe(3, 3, 4, 4, 4, 5, 5, 6, 6, 6), am(36)).art, 'schlechter');
  // Wer kaum etwas spürt, bekommt keinen Rat zum Arztbesuch
  assert.equal(P.schmerzVerlauf(reihe(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0), am(44)).art, 'frei');
  assert.equal(P.schmerzVerlauf(reihe(0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1), am(44)).art, 'frei');
  assert.equal(P.schmerzVerlauf(reihe(2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2), am(44)).art, 'gleich');
});
