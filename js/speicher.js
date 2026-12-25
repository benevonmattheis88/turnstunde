// Alles bleibt auf dem Gerät: ein JSON-Eintrag im Browserspeicher, dazu Sichern und Einlesen als Datei.
import { STANDARD, vorschlagTage } from './plan.js';
import { UEBUNGEN, ERSATZ } from './uebungen.js';
import { pruefeStrecken } from './strecken.js';

const SCHLUESSEL = 'turnstunde.v1';
const leer = () => ({ version: 1, eingerichtet: false, einstellungen: { ...STANDARD }, staende: {}, verlauf: [], laeufe: [], beschwerden: [], strecken: null, vorgemerkt: null, ohneHanteln: null, laufend: null, kalenderBis: null, gesichert: null, spaeter: null });

const zahl = (x, a, b, sonst) => (Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : sonst);
const wahl = (x, liste, sonst) => (liste.includes(x) ? x : sonst);
const uhrzeit = (x, sonst) => (typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : sonst);
const tagText = x => (typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) ? x : null);
const LAUFARTEN = ['lang', 'locker', 'kurz', 'zuegig'];
const kennung = x => (typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x) ? x : null);
const datum = x => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? new Date(x).toISOString() : null);

const nachTag = (a, b) => a.datum.localeCompare(b.datum);
// Zeit, Gefühl und Schulter (0 bis 10) dürfen fehlen, zum Beispiel bei alten Läufen.
const nurLaeufe = roh => (Array.isArray(roh) ? roh : [])
  .filter(l => tagText(l?.datum) && Number.isFinite(l.km) && l.km > 0)
  .map(l => ({ datum: l.datum, km: Math.round(zahl(l.km, 0.1, 100) * 100) / 100, minuten: Number.isFinite(l.minuten) && l.minuten > 0 ? Math.round(zahl(l.minuten, 1, 1200)) : null, gefuehl: wahl(l.gefuehl, ['leicht', 'gut', 'zuviel'], null), art: wahl(l.art, LAUFARTEN, null), strecke: kennung(l.strecke),
    schulter: Number.isFinite(l.schulter) ? Math.round(zahl(l.schulter, 0, 10)) : null }))
  .sort(nachTag);
const zielMinuten = x => (Number.isFinite(x) ? Math.round(zahl(x, 80, 240)) : null);

// Nimmt nur an, was die App kennt. So kann eine kaputte oder fremde Datei nichts durcheinanderbringen.
export function pruefe(roh) {
  const z = leer();
  if (!roh || typeof roh !== 'object') return z;
  const e = roh.einstellungen || {};
  z.eingerichtet = roh.eingerichtet === true;
  z.einstellungen = {
    proWoche: wahl(e.proWoche, [1, 2, 3], STANDARD.proWoche),
    minuten: wahl(e.minuten, [10, 15, 20, 30], STANDARD.minuten),
    beine: wahl(e.beine, ['aus', 'wenig', 'normal'], STANDARD.beine),
    schulter: e.schulter === true,
    stimme: e.stimme !== false,
    musik: wahl(e.musik, ['eigene', 'andere', 'aus'], STANDARD.musik),
    lautstaerke: zahl(e.lautstaerke, 0, 1, STANDARD.lautstaerke),
    film: wahl(e.film, ['flach', 'raum'], STANDARD.film),
    krafttage: null, kalender: e.kalender !== false,
    kraftZeit: uhrzeit(e.kraftZeit, STANDARD.kraftZeit),
    erinnerung: wahl(e.erinnerung, [15, 30, 60, 120, null], STANDARD.erinnerung),
  };
  const wochentage = x => (Array.isArray(x) ? [0, 1, 2, 3, 4, 5, 6].filter(t => x.includes(t)) : []);
  const tage = wochentage(e.krafttage), lauftage = wochentage(e.lauftage);
  if (tage.length === z.einstellungen.proWoche) z.einstellungen.krafttage = tage;
  // Früher richteten sich die Krafttage nach festen Lauftagen. Sie bleiben, wie sie waren, damit sie zum Kalender passen.
  else if (lauftage.length) z.einstellungen.krafttage = vorschlagTage({ proWoche: z.einstellungen.proWoche, lauftage, langerLauf: wahl(e.langerLauf, lauftage, null) });
  z.einstellungen.rennen = tagText(e.rennen); z.einstellungen.laengsterAm = tagText(e.laengsterAm ?? e.laufStart);
  z.einstellungen.zielzeit = zielMinuten(e.zielzeit);
  z.einstellungen.laengster = Number.isFinite(e.laengster) ? zahl(e.laengster, 1, 60) : null;
  z.strecken = pruefeStrecken(roh.strecken);
  z.einstellungen.startort = z.strecken?.strecken.some(s => s.start === e.startort) ? e.startort : null;
  z.einstellungen.tausch = Object.fromEntries(Object.entries(e.tausch || {}).filter(([von, zu]) => Object.hasOwn(ERSATZ, von) && ERSATZ[von].includes(zu)));
  z.kalenderBis = tagText(roh.kalenderBis); z.ohneHanteln = tagText(roh.ohneHanteln);
  z.gesichert = datum(roh.gesichert); z.spaeter = datum(roh.spaeter);
  for (const [id, s] of Object.entries(roh.staende || {})) {
    const u = Object.hasOwn(UEBUNGEN, id) && UEBUNGEN[id];
    if (!u || !s) continue;
    const stufe = Math.round(zahl(s.stufe, 0, u.stufen.length - 1, u.start));
    z.staende[id] = {
      stufe, ziel: Math.round(zahl(s.ziel, u.stufen[stufe].min, u.stufen[stufe].max, u.stufen[stufe].min)),
      getestet: s.getestet === true, unter: zahl(s.unter, 0, 5, 0), ruheBis: datum(s.ruheBis),
    };
  }
  for (const v of Array.isArray(roh.verlauf) ? roh.verlauf : []) {
    if (!datum(v?.datum)) continue;
    z.verlauf.push({
      datum: datum(v.datum), typ: v.typ === 'B' ? 'B' : 'A', minuten: Math.round(zahl(v.minuten, 0, 300, 0)), ohne: v.ohne === true,
      uebungen: (Array.isArray(v.uebungen) ? v.uebungen : []).filter(x => Object.hasOwn(UEBUNGEN, x?.id)).map(x => ({
        id: x.id, stufe: Math.round(zahl(x.stufe, 0, UEBUNGEN[x.id].stufen.length - 1, 0)),
        geschafft: (Array.isArray(x.geschafft) ? x.geschafft : []).map(n => Math.round(zahl(n, 0, 999, 0))), ...(x.nebenbei === true && { nebenbei: true }),
      })),
    });
  }
  z.verlauf.sort((a, b) => a.datum.localeCompare(b.datum));
  z.laeufe = nurLaeufe(roh.laeufe);
  const v = roh.vorgemerkt;
  if (tagText(v?.datum) && Number.isFinite(v.km) && v.km > 0) z.vorgemerkt = { datum: v.datum, km: Math.round(zahl(v.km, 0.5, 100) * 10) / 10, art: wahl(v.art, LAUFARTEN, null), tempoKm: Number.isFinite(v.tempoKm) ? Math.round(zahl(v.tempoKm, 1, 10)) : null, strecke: kennung(v.strecke) };
  z.beschwerden = (Array.isArray(roh.beschwerden) ? roh.beschwerden : [])
    .filter(b => datum(b?.datum) && Number.isFinite(b.wert))
    .map(b => ({ datum: datum(b.datum), wert: Math.round(zahl(b.wert, 0, 10, 0)) }));
  return z;
}

export function lade() {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL));
    const z = pruefe(roh);
    z.laufend = roh?.laufend ?? null;     // nur aus dem eigenen Speicher, nie aus einer Datei
    return z;
  } catch { return leer(); }
}
export const sichere = z => localStorage.setItem(SCHLUESSEL, JSON.stringify(z));

/* ---------- Beschwerden vor dem Training ---------- */

const amTag = d => new Date(d).toDateString();
export const beschwerdeHeute = (z, jetzt = new Date()) => z.beschwerden.find(b => amTag(b.datum) === amTag(jetzt))?.wert ?? null;
// Zählt sofort, auch wenn danach kein Training folgt: Gerade die starken Tage sollen in der Kurve stehen. Ein Wert je Tag.
export function merkeBeschwerde(z, wert, jetzt = new Date()) {
  z.beschwerden = [...z.beschwerden.filter(b => amTag(b.datum) !== amTag(jetzt)), { datum: jetzt.toISOString(), wert }];
}

const WOCHE = 7 * 86400000;
// Alle vier Wochen, zum ersten Mal zwei Wochen nach dem ersten Training. Nur wenn etwas Neues dazugekommen ist.
export function sicherungFaellig(z, jetzt = new Date()) {
  const neu = [...z.verlauf, ...z.laeufe].filter(v => !z.gesichert || v.datum > z.gesichert).sort((a, b) => a.datum.localeCompare(b.datum));
  if (neu.length < 2 || (z.spaeter && new Date(z.spaeter) > jetzt)) return false;
  return z.gesichert ? jetzt - new Date(z.gesichert) >= 4 * WOCHE : jetzt - new Date(neu[0].datum) >= 2 * WOCHE;
}

/* ---------- Nur die Läufe als Datei ---------- */

export const laeufeDatei = z => ({ art: 'turnstunde-laeufe', version: 1, rennen: z.einstellungen.rennen, zielzeit: z.einstellungen.zielzeit, laeufe: z.laeufe });
// Liefert null, wenn es keine Datei mit Läufen ist.
export function pruefeLaeufe(roh) {
  if (roh?.art !== 'turnstunde-laeufe') return null;
  const laeufe = nurLaeufe(roh.laeufe), rennen = tagText(roh.rennen);
  return laeufe.length || rennen ? { laeufe, rennen, zielzeit: zielMinuten(roh.zielzeit) } : null;
}
// Fügt dazu, was noch fehlt. Derselbe Tag und fast dieselbe Länge ist derselbe Lauf: Er bleibt und bekommt nur, was ihm fehlt.
export function fuegeLaeufeHinzu(da, dazu) {
  const alle = da.map(l => ({ ...l })), frei = new Set(alle);
  let neu = 0;
  for (const l of dazu) {
    const gleich = [...frei].filter(x => x.datum === l.datum && Math.abs(x.km - l.km) < 0.1).sort((a, b) => Math.abs(a.km - l.km) - Math.abs(b.km - l.km))[0];
    if (gleich) { frei.delete(gleich); for (const k of ['minuten', 'gefuehl', 'art', 'strecke', 'schulter']) gleich[k] ??= l[k]; } else { alle.push({ ...l }); neu++; }
  }
  return { laeufe: alle.sort(nachTag), neu };
}

/* ---------- Dateien übergeben ---------- */

const tagHeute = () => new Date().toISOString().slice(0, 10);
export const gibAus = z => uebergib(`turnstunde-${tagHeute()}.json`, { ...z, laufend: null });
export const gibLaeufeAus = z => uebergib(`turnstunde-laeufe-${tagHeute()}.json`, laeufeDatei(z));
// Liefert true, wenn die Datei übergeben wurde, und false, wenn man das Teilen abgebrochen hat.
async function uebergib(name, inhalt) {
  const datei = new File([JSON.stringify(inhalt, null, 1)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return true; } catch (f) { if (f.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(datei); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}
export function liesEin(text) {
  const roh = JSON.parse(text);
  if (roh?.version !== 1 || !Array.isArray(roh.verlauf)) throw new Error('Das ist keine Sicherung dieser App.');
  return pruefe(roh);
}
