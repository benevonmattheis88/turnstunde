// Trainingsplan und Steigerung. Reine Rechenlogik ohne Bildschirm, getestet in tests/plan.test.mjs.
import { UEBUNGEN, AUFWAERMEN, ERSATZ } from './uebungen.js';

export const PAUSE = 40;        // Sekunden zwischen zwei Sätzen
export const BEREIT = 8;        // Zeit, um in Position zu kommen
export const WECHSEL = 6;       // Seitenwechsel bei einseitigen Übungen
export const TEST_MAX = 5;      // so viele Wiederholungen über der Obergrenze, bis ein Testsatz endet
export const TEST_MAX_ZEIT = 10; // dasselbe in Sekunden, bei Übungen zum Halten

export const STANDARD = {
  proWoche: 2, minuten: 20, beine: 'wenig',
  schulter: false, stimme: true, musik: 'eigene', lautstaerke: 0.5, film: 'raum',
  krafttage: null, kalender: true, kraftZeit: '18:00', erinnerung: 30,
  rennen: null, tausch: {}, zielzeit: null, laengster: null, laengsterAm: null, startort: null,
};

const TAG = 86400000;
const nurDatum = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const wochentag = d => (d.getDay() + 6) % 7;               // 0 = Montag
export const wochenstart = d => { const x = nurDatum(d); x.setDate(x.getDate() - wochentag(d)); return x; };
export const inDieserWoche = (verlauf, jetzt) => {
  const a = wochenstart(jetzt);
  const b = new Date(a); b.setDate(b.getDate() + 7);
  return verlauf.filter(v => { const d = new Date(v.datum); return d >= a && d < b; });
};

/* ---------- Umfang ---------- */

// Reihenfolge, in der Sätze ins Training kommen. Was vorn steht, kommt auch in kurze Trainings.
const REIHE = {
  schulter: {
    A: ['rudern', 'liegestuetz', 'rudern', 'liegestuetz', 'reverseflys', 'plank', 'schulterheben', 'reverseflys', 'schulterheben',
      'BEINE', 'BEINE', 'rudern', 'liegestuetz', 'aussenrotation', 'plank', 'curls', 'curls', 'reverseflys', 'schulterheben', 'rudern', 'liegestuetz', 'curls', 'plank'],
    B: ['rudern', 'liegestuetz', 'rudern', 'liegestuetz', 'schulterheben', 'kaefer', 'schraegheben', 'schulterheben', 'schraegheben', 'aussenrotation',
      'BEINE', 'BEINE', 'rudern', 'liegestuetz', 'aussenrotation', 'kaefer', 'engliegestuetz', 'engliegestuetz', 'reverseflys', 'reverseflys', 'rudern', 'schulterheben', 'liegestuetz', 'kaefer'],
  },
  normal: {
    A: ['liegestuetz', 'rudern', 'liegestuetz', 'rudern', 'plank', 'schulterdruecken', 'reverseflys', 'schulterdruecken', 'reverseflys',
      'BEINE', 'BEINE', 'liegestuetz', 'rudern', 'plank', 'curls', 'curls', 'schulterdruecken', 'reverseflys', 'curls', 'liegestuetz', 'rudern', 'reverseflys', 'plank'],
    B: ['liegestuetz', 'rudern', 'liegestuetz', 'rudern', 'seitstuetz', 'schraegheben', 'engliegestuetz', 'schraegheben', 'engliegestuetz',
      'BEINE', 'BEINE', 'liegestuetz', 'rudern', 'situps', 'reverseflys', 'reverseflys', 'curls', 'curls', 'situps', 'schraegheben', 'rudern', 'reverseflys', 'liegestuetz'],
  },
};
const BEINUEBUNG = { A: 'kniebeuge', B: 'kreuzheben' };

export function startStand(id) {
  const u = UEBUNGEN[id];
  return { stufe: u.start, ziel: u.stufen[u.start].min, getestet: false, unter: 0, ruheBis: null };
}
export const standVon = (staende, id) => ({ ...startStand(id), ...(staende[id] || {}) });
export const stufeVon = (id, stand) => UEBUNGEN[id].stufen[Math.min(stand.stufe, UEBUNGEN[id].stufen.length - 1)];

export function satzSekunden(id, stand) {
  const u = UEBUNGEN[id], s = stufeVon(id, stand);
  const eine = u.zeit ? stand.ziel : s.takt.reduce((a, p) => a + p.s, 0) * stand.ziel;
  return s.seiten === 2 ? 2 * eine + WECHSEL : eine;
}

// ruhen: Die Beine sind wegen eines Laufs heute nicht dran, siehe beineRuhen in laufen.js.
export function beineErlaubt(e, jetzt, verlauf, ruhen = false) {
  if (e.beine === 'aus' || ruhen) return false;
  if (e.beine === 'wenig') {
    return !inDieserWoche(verlauf, jetzt).some(v => v.uebungen.some(x => UEBUNGEN[x.id]?.gruppe === 'beine'));
  }
  return true;
}

/* ---------- Halbmarathon ---------- */

// Tage bis zum Lauf, negativ danach.
export function tageBis(rennen, jetzt) {
  if (!rennen) return null;
  const [j, m, t] = rennen.split('-').map(Number);
  return Math.round((new Date(j, m - 1, t) - nurDatum(jetzt)) / TAG);
}
// Davor wird das Krafttraining kürzer, danach baut es sich wieder auf. null heißt: alles wie immer.
export function laufphase(e, jetzt = new Date()) {
  const d = tageBis(e.rennen, jetzt);
  if (d === null || d > 14 || d < -14) return null;
  const art = d === 0 ? 'heute' : d > 7 ? 'kuerzer' : d > 2 ? 'kurz' : d > 0 ? 'ruhe' : d >= -3 ? 'erholung' : d >= -7 ? 'wiederda' : 'aufbau';
  return { tage: d, art, pause: ['heute', 'ruhe', 'erholung'].includes(art), hoechstens: ['kuerzer', 'aufbau'].includes(art) ? 15 : 10 };
}

/* ---------- Übung tauschen ---------- */

// Mit Schwerpunkt Schulter und Nacken bleibt weg, was über Kopf geht oder am Nacken zieht.
const NICHT_BEI_SCHULTER = ['schulterdruecken', 'situps'];
export const ersatzFuer = (id, e) => (ERSATZ[id] || []).filter(x => !(e.schulter && NICHT_BEI_SCHULTER.includes(x)));
// Folgt den Täuschen bis zum Ende. Kreise kann es nicht geben, dafür sorgt tausche().
export function getauscht(id, e) {
  let x = id;
  for (let i = 0; i < 9 && ersatzFuer(x, e).includes(e.tausch?.[x]); i++) x = e.tausch[x];
  return x;
}
export function tausche(tausch, von, zu) {
  const neu = { ...tausch };
  delete neu[zu];
  if (zu === null) delete neu[von]; else neu[von] = zu;
  return neu;
}

export const naechsterTyp = verlauf => (verlauf.length && verlauf[verlauf.length - 1].typ === 'A' ? 'B' : 'A');

const HOECHSTENS = 4;           // Sätze je Übung, auch wenn zwei Plätze durch einen Tausch dieselbe bekommen

export function baueTraining({ einstellungen: e, staende, verlauf, jetzt = new Date(), minuten: wunsch = e.minuten, beineRuhen = false }) {
  const typ = naechsterTyp(verlauf), phase = laufphase(e, jetzt);
  const minuten = phase ? Math.min(wunsch, phase.hoechstens) : wunsch;
  const mitBeinen = minuten > 10 && !phase && beineErlaubt(e, jetzt, verlauf, beineRuhen);
  const aufwaermen = minuten <= 10 ? 60 : minuten <= 15 ? 120 : 180;
  let rest = minuten * 60 - aufwaermen;
  const anzahl = new Map();
  for (const platz of REIHE[e.schulter ? 'schulter' : 'normal'][typ]) {
    if (platz === 'BEINE' && !mitBeinen) continue;
    const id = getauscht(platz === 'BEINE' ? BEINUEBUNG[typ] : platz, e);
    if ((anzahl.get(id) || 0) >= HOECHSTENS) continue;
    const stand = standVon(staende, id);
    if (stand.ruheBis && new Date(stand.ruheBis) > jetzt) continue;
    const kosten = satzSekunden(id, stand) + BEREIT + PAUSE;
    if (kosten > rest + 20) { if (rest < 60) break; continue; }
    rest -= kosten;
    anzahl.set(id, (anzahl.get(id) || 0) + 1);
  }

  // Zwei Übungen wechseln sich ab: Während die eine Muskelgruppe arbeitet, ruht die andere.
  const da = id => anzahl.has(id);
  const haupt = ['liegestuetz', 'rudern'].filter(da);
  if (e.schulter) haupt.reverse();
  const rumpf = [...anzahl.keys()].filter(id => UEBUNGEN[id].gruppe === 'rumpf');
  const uebrige = [...anzahl.keys()].filter(id => !haupt.includes(id) && !rumpf.includes(id));
  const bloecke = [haupt];
  for (let i = 0; i < uebrige.length; i += 2) bloecke.push(uebrige.slice(i, i + 2));
  bloecke.push(rumpf);

  const saetze = [];
  for (const block of bloecke) {
    const runden = Math.max(0, ...block.map(id => anzahl.get(id)));
    for (let r = 0; r < runden; r++) for (const id of block) if (r < anzahl.get(id)) saetze.push({ id, nr: r + 1 });
  }

  const n = Math.max(2, Math.round(aufwaermen / 30));
  const schritte = AUFWAERMEN.slice(0, n).map(a => ({ art: 'aufwaermen', ...a, s: Math.round(aufwaermen / Math.min(n, AUFWAERMEN.length)) }));
  saetze.forEach(({ id, nr }, i) => {
    const stand = standVon(staende, id);
    schritte.push({ art: 'satz', id, nr, von: anzahl.get(id), stufe: stand.stufe, ziel: stand.ziel, test: !stand.getestet && nr === 1 });
    schritte.push({ art: 'pause', s: i === saetze.length - 1 ? 0 : PAUSE });
  });
  const dauer = aufwaermen + saetze.reduce((a, { id }) => a + satzSekunden(id, standVon(staende, id)) + BEREIT + PAUSE, 0) - (saetze.length ? PAUSE : 0);
  return {
    typ, schritte, dauer,
    uebungen: [...new Set(saetze.map(s => s.id))].map(id => ({ id, saetze: anzahl.get(id) })),
  };
}

/* ---------- Vorschlag für die Wochentage ---------- */

// lauftage und langerLauf stehen nur noch in älteren Speicherständen, siehe speicher.js.
export function vorschlagTage({ proWoche, lauftage = [], langerLauf = null }) {
  let beste = null;
  const waehle = (ab, tage) => {
    if (tage.length === proWoche) {
      let p = 0;
      for (const t of tage) {
        if (lauftage.includes(t)) p -= 3;
        if (t === langerLauf) p -= 10;
        if (langerLauf !== null && (t + 1) % 7 === langerLauf) p -= 2;
      }
      if (tage.length > 1) {
        const luecken = tage.map((t, i) => ((tage[(i + 1) % tage.length] - t + 7) % 7) || 7);
        p += Math.min(...luecken) < 2 ? -8 : 2 * Math.min(...luecken);
      }
      if (!beste || p > beste.p) beste = { p, tage: [...tage] };
      return;
    }
    for (let t = ab; t < 7; t++) waehle(t + 1, [...tage, t]);
  };
  waehle(0, []);
  return beste.tage;
}

// Selbst gewählte Tage gehen vor, sonst gilt der Vorschlag.
export const krafttage = e => e.krafttage ?? vorschlagTage(e);

/* ---------- Steigerung ---------- */

// saetze: [{ ziel, geschafft, reserve: 0 | 1 | 3, schmerz }], reserve = wie viele noch gegangen wären
// halten: rund um den Halbmarathon wird nichts schwerer
export function steigere(id, alt, saetze, jetzt = new Date(), halten = false) {
  const u = UEBUNGEN[id];
  const s = { ...alt };
  const einheit = u.zeit ? 's' : 'Wdh.';
  const hoechste = u.stufen.length - 1;
  const text = (vorher, grund) => ({
    stand: s, grund,
    vorher: `${vorher.ziel} ${einheit}, ${u.stufen[vorher.stufe].name}`,
    nachher: `${s.ziel} ${einheit}, ${u.stufen[s.stufe].name}`,
    richtung: s.stufe > vorher.stufe || (s.stufe === vorher.stufe && s.ziel > vorher.ziel) ? 'rauf'
      : s.stufe < vorher.stufe || s.ziel < vorher.ziel ? 'runter' : 'gleich',
  });
  if (!saetze.length) return text(alt, '');
  s.getestet = true;

  if (saetze.some(x => x.schmerz)) {
    s.unter = 0;
    if (s.stufe > 0) {
      s.stufe -= 1;
      s.ziel = u.stufen[s.stufe].min;
      return text(alt, 'Tat weh, deshalb eine Stufe leichter.');
    }
    s.ziel = u.stufen[0].min;
    s.ruheBis = new Date(nurDatum(jetzt).getTime() + 14 * TAG).toISOString();
    return text(alt, 'Tat weh, deshalb zwei Wochen Pause für diese Übung.');
  }

  const stufe = u.stufen[s.stufe];
  const schritt = u.zeit ? 5 : 1;

  if (!alt.getestet) {
    const erster = saetze[0].geschafft;
    if (erster > stufe.max && s.stufe < hoechste) {
      s.stufe += 1; s.ziel = u.stufen[s.stufe].min;
      return text(alt, 'Test bestanden, du startest eine Stufe höher.');
    }
    if (erster < stufe.min && s.stufe > 0) {
      s.stufe -= 1; s.ziel = u.stufen[s.stufe].min;
      return text(alt, 'Der Einstieg ist eine Stufe leichter.');
    }
    s.ziel = Math.min(stufe.max, Math.max(stufe.min, erster));
    return text(alt, 'Dein Startwert aus dem Test.');
  }

  const alle = saetze.every(x => x.geschafft >= x.ziel);
  const reserve = Math.min(...saetze.map(x => x.reserve));
  if (alle) {
    s.unter = 0;
    if (halten) return text(alt, 'Geschafft. Rund um den Halbmarathon bleibt das Ziel gleich.');
    if (reserve === 0) return text(alt, 'Geschafft, aber am Limit. Erst einmal wiederholen.');
    s.ziel += reserve >= 3 ? 2 * schritt : schritt;
    if (s.ziel > stufe.max) {
      if (s.stufe < hoechste) {
        s.stufe += 1; s.ziel = u.stufen[s.stufe].min;
        return text(alt, 'Obergrenze erreicht, ab jetzt die schwerere Variante.');
      }
      s.ziel = stufe.max;
      return text(alt, 'Du bist auf der höchsten Stufe.');
    }
    return text(alt, 'Alle Sätze geschafft.');
  }

  const schnitt = Math.round(saetze.reduce((a, x) => a + x.geschafft, 0) / saetze.length);
  s.unter = (s.unter || 0) + 1;
  if (s.unter >= 2 && schnitt < stufe.min && s.stufe > 0) {
    s.stufe -= 1; s.unter = 0;
    s.ziel = Math.round((u.stufen[s.stufe].min + u.stufen[s.stufe].max) / 2);
    return text(alt, 'Zweimal zu schwer, deshalb eine Stufe leichter.');
  }
  s.ziel = Math.max(stufe.min, Math.min(alt.ziel, schnitt));
  return text(alt, 'Ziel an deine geschafften Sätze angepasst.');
}

/* ---------- Fortschritt ---------- */

// Ein Wert je Training: die ganze Zahl ist die Stufe, der Rest der beste Satz zwischen unterem und oberem Ziel.
export function kurve(id, verlauf) {
  const stufen = UEBUNGEN[id].stufen;
  return verlauf.flatMap(v => v.uebungen.filter(x => x.id === id && x.geschafft.length).map(x => {
    const s = stufen[x.stufe], best = Math.max(...x.geschafft);
    return { datum: v.datum, stufe: x.stufe, best, wert: x.stufe + Math.min(1, Math.max(0, (best - s.min) / (s.max - s.min))) };
  }));
}

/* ---------- Beschwerden an Schulter und Nacken ---------- */

const KAUM = 2;
// werte: [{ datum, wert 0–10 }]. Vergleicht die ersten mit den letzten zwei Wochen.
export function schmerzVerlauf(werte, jetzt = new Date()) {
  if (werte.length < 4) return { art: 'sammeln' };
  const erster = new Date(werte[0].datum);
  const wochen = (jetzt - erster) / (7 * TAG);
  const mittel = l => l.reduce((a, x) => a + x.wert, 0) / l.length;
  const anfang = werte.filter(x => new Date(x.datum) - erster < 14 * TAG);
  const ende = werte.filter(x => jetzt - new Date(x.datum) < 14 * TAG);
  if (wochen < 4 || !ende.length) return { art: 'sammeln' };
  const diff = mittel(ende) - mittel(anfang);
  if (diff <= -1) return { art: 'besser', diff };
  if (mittel(ende) < KAUM) return { art: 'frei', diff };        // wer kaum etwas spürt, braucht keinen Rat zum Arztbesuch
  if (diff >= 1) return { art: 'schlechter', diff };
  return { art: wochen >= 6 ? 'gleich' : 'sammeln', diff };
}
