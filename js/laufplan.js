// Laufplan bis zum Halbmarathon. Reine Rechenlogik ohne Bildschirm, getestet in tests/laufplan.test.mjs.
// Leitplanke: Kein Lauf ist mehr als 10 % länger als der längste der 30 Tage davor.
// (Schuster Brandt Frandsen u. a., Br J Sports Med 2025, https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110)
import { wochentag, wochenstart, tageBis } from './plan.js';
import { tagSchluessel } from './kalender.js';

export const STRECKE = 21.0975;
export const GIPFEL = 19;            // längster Lauf im Plan, drei Wochen vor dem Rennen
const FRISCH = 30;                   // so viele Tage zählt ein Lauf für die Steigerung
const VORGABE = 10;                  // längster Lauf, wenn nichts angegeben ist

const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ausTag = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t); };
const halb = x => Math.round(x * 2) / 2;
const abHalb = x => Math.floor(x * 2 + 1e-9) / 2;
const grenze = (x, a, b) => Math.min(b, Math.max(a, x));
const abstand = (a, b) => Math.min((a - b + 7) % 7, (b - a + 7) % 7);

/* ---------- Tempo ---------- */

// Sekunden pro Kilometer. Locker heißt 30 bis 60 Sekunden langsamer als das Zieltempo.
export function tempo(e) {
  if (!e.zielzeit) return null;
  const ziel = e.zielzeit * 60 / STRECKE, fuenf = x => Math.round(x / 5) * 5;
  return { ziel: Math.round(ziel), locker: [fuenf(ziel + 30), fuenf(ziel + 60)] };
}
export const alsTempo = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
export const alsZeit = min => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
export const alsKm = km => km.toLocaleString('de-DE', { maximumFractionDigits: 2 });
// Für den Kalender: großzügig gerechnet und auf fünf Minuten aufgerundet.
export const dauer = (km, e) => Math.ceil(km * (tempo(e)?.locker[1] ?? 435) / 300) * 5;

/* ---------- Plan ---------- */

const zielKm = k => (k >= 12 ? 2 : k >= 8 ? 3 : k >= 5 ? 4 : k >= 3 ? 5 : k === 2 ? 4 : 3);
const leichteWoche = k => k >= 4 && k % 4 === 0;

// Liefert alle Wochen vom Start des Plans bis zum Rennen, oder null, wenn etwas fehlt oder das Rennen vorbei ist.
// Aus den eingetragenen Läufen ergibt sich, wie es weitergeht. Wer noch nie etwas eingetragen hat, bekommt den Plan, als hätte er alles geschafft.
export function laufplan(e, laeufe, jetzt = new Date()) {
  const rest = tageBis(e.rennen, jetzt);
  if (rest === null || rest < 0 || !e.lauftage.length) return null;
  const heute = plusTage(jetzt, 0), lang = e.langerLauf ?? Math.max(...e.lauftage);
  const start = e.laufStart && ausTag(e.laufStart) < heute ? ausTag(e.laufStart) : heute;
  const rennen = ausTag(e.rennen), letzte = wochenstart(rennen), dieseWoche = wochenstart(jetzt);
  const bekannt = laeufe.map(l => ({ tag: ausTag(l.datum), km: l.km, gefuehl: l.gefuehl }));
  const laengsterVor = montag => Math.max(0, ...bekannt.filter(l => l.tag < montag && l.tag >= plusTage(montag, -FRISCH)).map(l => l.km));
  const wochen = [];

  for (let montag = wochenstart(start), i = 0; montag <= letzte; montag = plusTage(montag, 7), i++) {
    const k = Math.round((letzte - montag) / (7 * 86400000));
    if (i === 0) bekannt.push({ tag: plusTage(montag, -1), km: 0.8 * (e.laengster ?? (laengsterVor(montag) || VORGABE)), gedacht: true });
    const basis = laengsterVor(montag) || Math.max(5, 0.7 * Math.max(...bekannt.map(l => l.km)));
    const zuviel = i > 0 && bekannt.some(l => l.gefuehl === 'zuviel' && l.tag >= plusTage(montag, -7) && l.tag < montag);

    let art = k === 0 ? 'rennen' : k <= 2 ? 'kuerzer' : i > 0 && (zuviel || leichteWoche(k)) ? 'leicht' : 'aufbau', km;
    if (art === 'aufbau') {
      const uebrig = [...Array(k - 2).keys()].filter(n => !leichteWoche(k - n)).length;      // Aufbauwochen bis zum längsten Lauf
      const wunsch = i === 0 ? bekannt.at(-1).km : basis + Math.max(0, GIPFEL - basis) / Math.max(1, uebrig);
      km = Math.min(halb(wunsch), Math.max(abHalb(basis * 1.1), abHalb(basis)), GIPFEL);
    } else if (art === 'leicht') km = halb(basis * 0.7);
    else if (art === 'kuerzer') km = halb(basis * (k === 2 ? 0.8 : 0.6));
    km = Math.max(4, km ?? 0);

    const eintraege = [], kurz = e.lauftage.filter(t => t !== lang || k === 0);
    const zuegigerTag = kurz.reduce((a, t) => (a === null || abstand(t, lang) > abstand(a, lang) ? t : a), null);
    for (const t of kurz) {
      const tag = plusTage(montag, t), davor = Math.round((rennen - tag) / 86400000);
      if (k === 0) {
        // Rennwoche: noch zweimal kurz bewegen, die letzten beiden Tage frei.
        if (davor >= 4 && !eintraege.length) eintraege.push({ tag, art: 'zuegig', km: 5, tempoKm: 2 });
        else if (davor > 2) eintraege.push({ tag, art: 'locker', km: 4 });
      } else if (t === zuegigerTag && i > 0 && art !== 'leicht') eintraege.push({ tag, art: 'zuegig', km: zielKm(k) + 3, tempoKm: zielKm(k) });
      else eintraege.push({ tag, art: 'locker', km: grenze(halb(km * 0.5), 4, 7) });
    }
    if (k === 0) eintraege.push({ tag: rennen, art: 'rennen', km: 21.1 });
    else eintraege.push({ tag: plusTage(montag, lang), art: 'lang', km, ...(art !== 'leicht' && i > 0 && { 6: { tempoKm: 3 }, 2: { tempoKm: 5 } }[k]) });
    const uebrige = eintraege.filter(x => x.tag >= start).sort((a, b) => a.tag - b.tag).map(x => ({ ...x, tag: tagSchluessel(x.tag) }));
    wochen.push({ montag: tagSchluessel(montag), k, art, zuviel: zuviel && art === 'leicht', jetzt: +montag === +dieseWoche, lang: k ? km : 21.1, laeufe: uebrige });

    // Was noch kommt, gilt als gelaufen. Vergangenes nur, solange es gar keine Einträge gibt.
    const langerTag = plusTage(montag, lang), schonDa = laeufe.some(l => +wochenstart(ausTag(l.datum)) === +montag && l.km >= 0.8 * km);
    if (k && langerTag >= start && !schonDa && (langerTag >= heute || !laeufe.length)) bekannt.push({ tag: langerTag, km, gedacht: true });
  }
  return { wochen, tage: rest, aktuell: wochen.findIndex(w => w.jetzt) };
}

export const beschreibung = l => ({
  lang: `Ruhig, du solltest dich noch unterhalten können.${l.tempoKm ? ` Die letzten ${l.tempoKm} km im Zieltempo.` : ''}`,
  locker: 'Ganz locker, ohne auf die Zeit zu achten.',
  zuegig: `2 km einlaufen, ${l.tempoKm} km im Zieltempo, ${alsKm(l.km - 2 - l.tempoKm)} km auslaufen.`,
  rennen: 'Die ersten zwei Kilometer bewusst bremsen.',
}[l.art]);
export const TITEL = { lang: 'Langer Lauf', locker: 'Lockerer Lauf', zuegig: 'Zügiger Lauf', rennen: 'Halbmarathon' };

/* ---------- Abgleich mit den eingetragenen Läufen ---------- */

export function proTag(laeufe) {
  const tage = new Map();
  for (const l of laeufe) { const t = tage.get(l.datum) ?? { datum: l.datum, km: 0, minuten: 0 }; t.km += l.km; t.minuten += l.minuten; tage.set(l.datum, t); }
  return [...tage.values()];
}
// Ordnet einer Woche zu, was gelaufen wurde: zuerst am geplanten Tag, dann nach ähnlicher Länge an einem anderen Tag.
export function abgleich(woche, laeufe) {
  const ende = tagSchluessel(plusTage(ausTag(woche.montag), 7));
  let frei = proTag(laeufe).filter(l => l.datum >= woche.montag && l.datum < ende);
  const nimm = l => { frei = frei.filter(x => x !== l); return l; };
  const plan = woche.laeufe.map(p => { const l = frei.find(x => x.datum === p.tag); return { ...p, gelaufen: l ? nimm(l) : null }; });
  for (const p of [...plan].filter(x => !x.gelaufen).sort((a, b) => b.km - a.km)) {
    const l = frei.filter(x => x.km >= 0.6 * p.km).sort((a, b) => Math.abs(a.km - p.km) - Math.abs(b.km - p.km))[0];
    if (l) p.gelaufen = nimm(l);
  }
  return { plan, dazu: frei };
}
