import test from 'node:test';
import assert from 'node:assert/strict';
import { UEBUNGEN, OHNE_HANTELN, ERSATZ, brauchtGewicht } from '../js/uebungen.js';
import * as P from '../js/plan.js';
import { pruefe } from '../js/speicher.js';

const JETZT = new Date(2027, 0, 6, 18), e = (x = {}) => ({ ...P.STANDARD, ...x });
const alle = stufe => Object.fromEntries(Object.entries(UEBUNGEN).filter(([, u]) => !u.ohne).map(([id, u]) => {
  const s = Math.min(u.stufen.length - 1, Math.round(stufe * (u.stufen.length - 1)));
  return [id, { ...P.startStand(id), getestet: true, stufe: s, ziel: u.stufen[s].min }];
}));
const training = (staende, x = {}, mehr = {}) => P.baueTraining({ einstellungen: e(x), staende, verlauf: [], jetzt: JETZT, ohneHanteln: true, ...mehr });

test('Ohne Hanteln: nie ein Gewicht, Zeit gefüllt, höchstens vier Sätze je Übung', () => {
  for (const stufe of [0, 0.3, 0.6, 1]) for (const minuten of [10, 15, 20, 30]) for (const schulter of [true, false]) for (const typ of ['A', 'B']) {
    const t = training(alle(stufe), { minuten, schulter }, { verlauf: [{ datum: '2027-01-04T17:00:00Z', typ, uebungen: [] }] }), wo = JSON.stringify({ stufe, minuten, schulter, typ, u: t.uebungen });
    for (const s of t.schritte.filter(s => s.art === 'satz')) assert.ok(!brauchtGewicht(UEBUNGEN[s.id].stufen[s.stufe]), wo);
    assert.ok(t.uebungen.every(u => u.saetze <= 4) && t.uebungen.length >= 3, wo);
    assert.ok(t.dauer / 60 <= minuten + 0.5 && t.dauer / 60 >= minuten * 0.8, `${t.dauer / 60} ${wo}`);
    if (schulter) assert.ok(!t.uebungen.some(u => ['schulterdruecken', 'situps'].includes(u.id)), wo);
  }
});

test('Ohne Hanteln: Rücken, Brust und Schulter bleiben dabei', () => {
  const ids = [...training(alle(0.5), { minuten: 20, schulter: true }, { verlauf: [{ datum: '2027-01-04T17:00:00Z', typ: 'B', uebungen: [] }] }).uebungen].map(u => u.id);
  assert.ok(ids.includes('ellbogendruck') && ids.includes('kobra'), ids.join());
  assert.ok(ids.includes('liegestuetz') || ids.includes('engliegestuetz'), ids.join());
});

test('Die Stufe ohne Hanteln passt zum Stand mit Hanteln, ein Testsatz macht sie genau', () => {
  const stufe = (rudern, verlauf = [], mehr = {}) => P.besetze('rudern', { einstellungen: e(), staende: { rudern: { ...P.startStand('rudern'), getestet: true, stufe: rudern }, ...mehr }, verlauf, jetzt: JETZT, ohneHanteln: true });
  assert.deepEqual([stufe(0).id, stufe(0).stufe, stufe(0).test], ['ellbogendruck', 0, true]);
  assert.equal(stufe(6).stufe, 3);
  assert.ok(stufe(3).stufe > 0 && stufe(3).stufe < 3);
  // Wer schon einmal ohne Hanteln trainiert hat, macht dort weiter. Nach langer Zeit wird neu getestet.
  const eigen = { ellbogendruck: { ...P.startStand('ellbogendruck'), getestet: true, stufe: 1, ziel: 11 } };
  const kuerzlich = [{ datum: '2026-12-20T17:00:00Z', typ: 'A', uebungen: [{ id: 'ellbogendruck', stufe: 1, geschafft: [11] }] }];
  assert.deepEqual([stufe(6, kuerzlich, eigen).stufe, stufe(6, kuerzlich, eigen).ziel, stufe(6, kuerzlich, eigen).test], [1, 11, false]);
  assert.deepEqual([stufe(6, [], eigen).stufe, stufe(6, [], eigen).test], [3, true]);
});

test('Stufen ohne Gewicht zählen normal, leichtere lassen den Stand in Ruhe', () => {
  // Liegestütz auf einer Stufe ohne Gewicht: alles wie sonst.
  const st = { liegestuetz: { ...P.startStand('liegestuetz'), getestet: true, stufe: 4, ziel: 8 } };
  assert.deepEqual(P.besetze('liegestuetz', { einstellungen: e(), staende: st, verlauf: [], jetzt: JETZT, ohneHanteln: true }), { id: 'liegestuetz', stufe: 4, ziel: 8, test: false, nebenbei: false });
  // Mit Rucksack ist die schwerste Stufe ohne Gewicht dran, der Stand bleibt, auch wenn es heute leicht war.
  const oben = { liegestuetz: { ...st.liegestuetz, stufe: 8, ziel: 9 } };
  const p = P.besetze('liegestuetz', { einstellungen: e(), staende: oben, verlauf: [], jetzt: JETZT, ohneHanteln: true });
  assert.equal(p.nebenbei, true); assert.equal(p.stufe, 6);
  const satz = { ...p, art: 'satz', nr: 1, von: 1 };
  const r = P.verbuche({ schritte: [satz], ergebnisse: [{ ...satz, geschafft: 12, reserve: 3, schmerz: false }], staende: oben, jetzt: JETZT });
  assert.deepEqual(r.staende.liegestuetz, oben.liegestuetz); assert.match(r.aenderungen[0].grund, /Dein Stand bleibt/);
  // In der Fortschrittskurve taucht die leichtere Stufe nicht auf, im gespeicherten Verlauf schon.
  const v = pruefe({ version: 1, verlauf: [{ datum: JETZT.toISOString(), typ: 'A', minuten: 20, uebungen: r.uebungen }] }).verlauf;
  assert.deepEqual(v[0].uebungen, [{ id: 'liegestuetz', stufe: 6, geschafft: [12], nebenbei: true }]); assert.deepEqual(P.kurve('liegestuetz', v), []);
  // Tut es weh, zählt das trotzdem.
  assert.notDeepEqual(P.verbuche({ schritte: [satz], ergebnisse: [{ ...satz, geschafft: 5, reserve: null, schmerz: true }], staende: oben, jetzt: JETZT }).staende.liegestuetz, oben.liegestuetz);
});

test('Jede Übung mit Gewicht hat etwas für Tage ohne Hanteln, Matten-Übungen haben eigene Stufen', () => {
  for (const [id, u] of Object.entries(UEBUNGEN)) {
    if (u.ohne) { assert.ok(u.stufen.length >= 2 && u.stufen.every(s => !brauchtGewicht(s)), id); assert.ok(ERSATZ[id].every(x => UEBUNGEN[x].ohne), id); continue; }
    if (!u.stufen.some(brauchtGewicht)) continue;
    assert.ok(OHNE_HANTELN[id] ? UEBUNGEN[OHNE_HANTELN[id]] : u.stufen.some(s => !brauchtGewicht(s)), id);
  }
});

test('Ein ganzes Training ohne Hanteln wird verbucht und beim nächsten Mal weitergezählt', () => {
  const t = training({}, { minuten: 20 }), ergebnisse = t.schritte.filter(s => s.art === 'satz').map(s => ({ ...s, geschafft: s.test ? 12 : s.ziel, reserve: 1, schmerz: false }));
  const r = P.verbuche({ schritte: t.schritte, ergebnisse, staende: {}, jetzt: JETZT });
  assert.ok(r.staende.ellbogendruck.getestet && r.uebungen.length === t.uebungen.length);
  const z = pruefe({ version: 1, staende: r.staende, verlauf: [{ datum: JETZT.toISOString(), typ: t.typ, minuten: 20, ohne: true, uebungen: r.uebungen }], ohneHanteln: '2027-01-06' });
  assert.equal(z.verlauf[0].ohne, true); assert.equal(z.ohneHanteln, '2027-01-06'); assert.equal(pruefe({ ohneHanteln: '<b>' }).ohneHanteln, null);
  const morgen = P.baueTraining({ einstellungen: e({ minuten: 20 }), staende: z.staende, verlauf: z.verlauf, jetzt: new Date(2027, 0, 8, 18), ohneHanteln: true });
  assert.ok(morgen.uebungen.filter(u => u.id === 'ellbogendruck').every(u => !u.test));
});
