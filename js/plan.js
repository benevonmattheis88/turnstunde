// Trainingsplan und Steigerung. Reine Rechenlogik ohne Bildschirm, getestet in tests/plan.test.mjs.
import { UEBUNGEN, AUFWAERMEN, ERSATZ, OHNE_HANTELN, brauchtGewicht, rucksack } from './uebungen.js';

export const PAUSE = 40;        // Sekunden zwischen zwei Sätzen
export const UMPACKEN = 40;     // so viel länger, wenn der Rucksack danach ein anderes Gewicht braucht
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
// Tiefe Schultermuskeln und Bizeps stehen weit vorn, damit sie auch bei 20 Minuten jede Woche drankommen.
const REIHE = {
  schulter: {
    A: ['rudern', 'liegestuetz', 'rudern', 'liegestuetz', 'schulterheben', 'curls', 'reverseflys', 'plank', 'schulterheben', 'reverseflys',
      'BEINE', 'BEINE', 'rudern', 'liegestuetz', 'curls', 'aussenrotation', 'plank', 'reverseflys', 'schulterheben', 'rudern', 'liegestuetz', 'curls', 'plank'],
    B: ['rudern', 'liegestuetz', 'rudern', 'liegestuetz', 'schulterheben', 'aussenrotation', 'schraegheben', 'kaefer', 'schulterheben', 'schraegheben',
      'BEINE', 'BEINE', 'rudern', 'liegestuetz', 'aussenrotation', 'kaefer', 'engliegestuetz', 'engliegestuetz', 'reverseflys', 'reverseflys', 'rudern', 'schulterheben', 'liegestuetz', 'kaefer'],
  },
  normal: {
    A: ['liegestuetz', 'rudern', 'liegestuetz', 'rudern', 'schulterdruecken', 'curls', 'plank', 'reverseflys', 'schulterdruecken', 'reverseflys',
      'BEINE', 'BEINE', 'liegestuetz', 'rudern', 'plank', 'curls', 'schulterdruecken', 'reverseflys', 'curls', 'liegestuetz', 'rudern', 'reverseflys', 'plank'],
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

/* ---------- Heute ohne Hanteln ---------- */

const LANGE_HER = 42 * TAG;
// Eine noch nie gemachte Übung beginnt nicht bei null, wenn man in einer ähnlichen schon weit ist. Lieber etwas zu leicht, der Testsatz macht es genau.
const VERWANDT = { engliegestuetz: 'liegestuetz' };
const passendeStufe = (id, stand, zu) => Math.floor(stand.stufe / (UEBUNGEN[id].stufen.length - 1) * (UEBUNGEN[zu].stufen.length - 1));
// Womit ein Platz im Training heute besetzt wird: { id, stufe, ziel, test, nebenbei }, oder null, wenn er frei bleibt.
// nebenbei: leichter als der eigene Stand, weil das Gewicht fehlt (true) oder noch ein Umpacken nötig wäre ('umpacken'). Der Stand ändert sich dadurch nicht.
export function besetze(id, { einstellungen: e, staende, verlauf, jetzt = new Date(), ohneHanteln = false }) {
  const stand = standVon(staende, id), stufen = UEBUNGEN[id].stufen;
  if (!stand.getestet && VERWANDT[id]) {
    stand.stufe = Math.max(stand.stufe, passendeStufe(VERWANDT[id], standVon(staende, VERWANDT[id]), id));
    stand.ziel = stufen[stand.stufe].min;
  }
  if (stand.ruheBis && new Date(stand.ruheBis) > jetzt) return null;
  if (!ohneHanteln || !brauchtGewicht(stufeVon(id, stand))) return { id, stufe: stand.stufe, ziel: stand.ziel, test: !stand.getestet, nebenbei: false };
  if (OHNE_HANTELN[id]) {
    const zu = getauscht(OHNE_HANTELN[id], e), p = besetze(zu, { einstellungen: e, staende, verlauf, jetzt, ohneHanteln });
    if (!p || !UEBUNGEN[p.id].ohne) return p;
    // Beim ersten Mal und nach langer Zeit richtet sich die Stufe danach, wie weit man mit Hanteln ist.
    const frisch = verlauf.some(v => jetzt - new Date(v.datum) < LANGE_HER && v.uebungen.some(x => x.id === p.id));
    if (!p.test && frisch) return p;
    const passend = passendeStufe(id, stand, p.id);
    const stufe = p.test ? passend : Math.max(p.stufe, passend);
    return stufe === p.stufe && !p.test ? p : { ...p, stufe, ziel: UEBUNGEN[p.id].stufen[stufe].min, test: true };
  }
  return leichtere(id, stand, s => !brauchtGewicht(s), true);
}
// Die schwerste Stufe unter dem eigenen Stand, die heute geht.
function leichtere(id, stand, geht, nebenbei) {
  const stufen = UEBUNGEN[id].stufen, stufe = stufen.findLastIndex((s, i) => i < stand.stufe && geht(s));
  return stufe < 0 ? null : { id, stufe, ziel: stand.getestet ? stufen[stufe].max : stufen[stufe].min, test: false, nebenbei };
}

export function baueTraining({ einstellungen: e, staende, verlauf, jetzt = new Date(), minuten: wunsch = e.minuten, beineRuhen = false, ohneHanteln = false }) {
  const typ = naechsterTyp(verlauf), phase = laufphase(e, jetzt);
  const minuten = phase ? Math.min(wunsch, phase.hoechstens) : wunsch;
  const mitBeinen = minuten > 10 && !phase && beineErlaubt(e, jetzt, verlauf, beineRuhen);
  const aufwaermen = minuten <= 10 ? 60 : minuten <= 15 ? 120 : 180;
  let rest = minuten * 60 - aufwaermen;
  const anzahl = new Map(), plan = new Map();        // je Übung: Zahl der Sätze und was genau dran ist
  const sack = id => rucksack(stufeVon(id, plan.get(id)));
  const gewichte = new Set();                        // im Rucksack, höchstens drei verschiedene je Training
  let zuletzt = null;
  for (const platz of REIHE[e.schulter ? 'schulter' : 'normal'][typ]) {
    if (platz === 'BEINE' && !mitBeinen) continue;
    const heute = besetze(getauscht(platz === 'BEINE' ? BEINUEBUNG[typ] : platz, e), { einstellungen: e, staende, verlauf, jetzt, ohneHanteln });
    if (!heute) continue;
    const id = heute.id;
    if ((anzahl.get(id) || 0) >= HOECHSTENS) continue;
    if (!plan.has(id)) {
      const kg = rucksack(stufeVon(id, heute));
      const statt = kg && gewichte.size >= 3 && !gewichte.has(kg) && leichtere(id, standVon(staende, id), s => !rucksack(s) || gewichte.has(rucksack(s)), 'umpacken');
      plan.set(id, statt || heute);
    }
    const packen = !anzahl.has(id) && sack(id) !== null && zuletzt !== null && sack(id) !== zuletzt;
    const kosten = satzSekunden(id, plan.get(id)) + BEREIT + PAUSE + (packen ? UMPACKEN : 0);
    if (kosten > rest + 20) { if (rest < 60) break; continue; }
    rest -= kosten;
    if (!anzahl.has(id) && sack(id)) { zuletzt = sack(id); gewichte.add(zuletzt); }
    anzahl.set(id, (anzahl.get(id) || 0) + 1);
  }

  // Zwei Übungen wechseln sich ab: Während die eine Muskelgruppe arbeitet, ruht die andere.
  const da = id => anzahl.has(id);
  const haupt = ['liegestuetz', da('rudern') ? 'rudern' : 'ellbogendruck'].filter(da);
  if (e.schulter) haupt.reverse();
  const rumpf = [...anzahl.keys()].filter(id => UEBUNGEN[id].gruppe === 'rumpf');
  const uebrige = [...anzahl.keys()].filter(id => !haupt.includes(id) && !rumpf.includes(id));
  // Zwei Übungen mit verschieden schwerem Rucksack kommen nacheinander, sonst müsste man nach jedem Satz umpacken.
  const zuZweit = ids => {
    const s = ids.map(sack).filter(x => x !== null);
    return new Set(s).size > 1 ? ids.map(id => [id]) : [ids];
  };
  const bloecke = zuZweit(haupt);
  for (let i = 0; i < uebrige.length; i += 2) bloecke.push(...zuZweit(uebrige.slice(i, i + 2)));
  bloecke.push(...zuZweit(rumpf));

  const saetze = [];
  for (const block of bloecke) {
    const runden = Math.max(0, ...block.map(id => anzahl.get(id)));
    for (let r = 0; r < runden; r++) for (const id of block) if (r < anzahl.get(id)) saetze.push({ id, nr: r + 1 });
  }

  const n = Math.max(2, Math.round(aufwaermen / 30));
  const schritte = AUFWAERMEN.slice(0, n).map(a => ({ art: 'aufwaermen', ...a, s: Math.round(aufwaermen / Math.min(n, AUFWAERMEN.length)) }));
  let gepackt = saetze.map(s => sack(s.id)).find(x => x !== null) ?? null, packzeit = 0;
  saetze.forEach(({ id, nr }, i) => {
    const { stufe, ziel, test, nebenbei } = plan.get(id);
    schritte.push({ art: 'satz', id, nr, von: anzahl.get(id), stufe, ziel, test: test && nr === 1, nebenbei });
    const naechster = i < saetze.length - 1 ? sack(saetze[i + 1].id) : null, umpacken = naechster !== null && naechster !== gepackt;
    if (umpacken) { gepackt = naechster; packzeit += UMPACKEN; }
    schritte.push({ art: 'pause', s: i === saetze.length - 1 ? 0 : PAUSE + (umpacken ? UMPACKEN : 0), ...(umpacken && { umpacken: naechster }) });
  });
  const dauer = aufwaermen + packzeit + saetze.reduce((a, { id }) => a + satzSekunden(id, plan.get(id)) + BEREIT + PAUSE, 0) - (saetze.length ? PAUSE : 0);
  return {
    typ, schritte, dauer, ohne: ohneHanteln,
    uebungen: [...new Set(saetze.map(s => s.id))].map(id => ({ ...plan.get(id), saetze: anzahl.get(id) })),
  };
}

// Was vor dem Training bereitliegen soll, jedes Teil einmal. Der Rucksack steht mit allen Gewichten da, in der Reihenfolge des Trainings.
export function bereitlegen(training) {
  const teile = new Set(), kilo = [];
  for (const s of training.schritte.filter(x => x.art === 'satz')) {
    const stufe = UEBUNGEN[s.id].stufen[s.stufe], kg = rucksack(stufe);
    if (kg && !kilo.includes(kg)) kilo.push(kg);
    stufe.geraet.split(' und ').filter(t => t !== 'kein Gerät' && !t.startsWith('Rucksack')).forEach(t => teile.add(t));
  }
  for (const t of ['2 kg', '5 kg']) if (teile.has(`2 × ${t}`)) teile.delete(t);
  const rang = t => (/kg$/.test(t) ? 0 : t === 'Matte' ? 1 : 2);
  const liste = [...teile].sort((a, b) => rang(a) - rang(b));
  if (kilo.length) liste.unshift(`Rucksack mit ${kilo[0]} kg${kilo.length > 1 ? `, später ${kilo.slice(1).join(' und ')} kg` : ''}`);
  return liste;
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

// saetze: [{ ziel, geschafft, reserve: 0 | 1 | 3 | null, schmerz, automatisch }], reserve = wie viele noch gegangen wären, null = keine Antwort.
// automatisch: Der Satz lief bis zum Ende durch, ohne dass jemand getippt oder etwas berichtigt hat. Ob er geschafft ist, weiß die App dann nicht.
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
    if (saetze[0].automatisch && saetze[0].reserve === null) {
      s.getestet = false;
      return text(alt, 'Beim Testsatz fehlte deine Rückmeldung. Er kommt beim nächsten Mal noch einmal.');
    }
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
  // Mehr Wiederholungen als verlangt sind auch eine Antwort.
  const antworten = saetze.map(x => x.reserve ?? (x.geschafft > x.ziel ? 1 : null)).filter(r => r !== null), reserve = Math.min(...antworten);
  if (alle) {
    s.unter = 0;
    if (halten) return text(alt, 'Geschafft. Rund um den Halbmarathon bleibt das Ziel gleich.');
    if (!antworten.length) return text(alt, 'Ohne deine Rückmeldung in der Pause bleibt das Ziel gleich.');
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

// Rechnet ein ganzes Training ab. Liefert die neuen Stände und je Übung, was sich ändert.
export function verbuche({ schritte, ergebnisse, staende, jetzt = new Date(), halten = false }) {
  const gruppen = new Map(), neu = { ...staende }, aenderungen = [];
  for (const x of ergebnisse) gruppen.set(x.id, [...(gruppen.get(x.id) || []), x]);
  for (const [id, saetze] of gruppen) {
    const eigen = standVon(staende, id), weh = saetze.some(x => x.schmerz);
    const nebenbei = schritte.find(s => s.id === id)?.nebenbei;
    if (nebenbei && !weh) {
      const s = UEBUNGEN[id].stufen[eigen.stufe];
      aenderungen.push({ id, stand: eigen, richtung: 'gleich', nachher: `${eigen.ziel} ${UEBUNGEN[id].zeit ? 's' : 'Wdh.'}, ${s.name}`, grund: nebenbei === 'umpacken' ? 'Heute war es eine leichtere Stufe, damit du den Rucksack nicht noch einmal umpacken musst. Dein Stand bleibt.' : 'Heute war es die schwerste Stufe ohne Gewicht. Dein Stand bleibt.' });
      continue;
    }
    // Es gilt die Stufe, die wirklich dran war. Bei Übungen ohne Hanteln kann sie vom gespeicherten Stand abweichen.
    const alt = nebenbei ? eigen : { ...eigen, stufe: saetze[0].stufe, ziel: saetze[0].ziel, getestet: !saetze[0].test };
    const r = steigere(id, alt, saetze, jetzt, halten);
    neu[id] = r.stand; aenderungen.push({ id, ...r });
  }
  return { staende: neu, aenderungen, uebungen: [...gruppen].map(([id, s]) => ({ id, stufe: s[0].stufe, geschafft: s.map(x => x.geschafft), ...(schritte.find(x => x.id === id)?.nebenbei && { nebenbei: true }) })) };
}

/* ---------- Fortschritt ---------- */

// Ein Wert je Training: die ganze Zahl ist die Stufe, der Rest der beste Satz zwischen unterem und oberem Ziel.
export function kurve(id, verlauf) {
  const stufen = UEBUNGEN[id].stufen;
  // Leichtere Ersatzstufen (nebenbei) sagen nichts über den Fortschritt.
  return verlauf.flatMap(v => v.uebungen.filter(x => x.id === id && x.geschafft.length && !x.nebenbei).map(x => {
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
