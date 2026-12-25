// Vorschläge für einen Lauf am selben Tag. Es gibt keinen festen Plan: Erst wer laufen will, fragt, was gerade passt.
// Reine Rechenlogik ohne Bildschirm, getestet in tests/laufen.test.mjs.
// Leitplanke: Kein Vorschlag ist mehr als 10 % länger als der längste Lauf der letzten 30 Tage.
// (Schuster Brandt Frandsen u. a., Br J Sports Med 2025, https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110)
import { tageBis } from './plan.js';
import { tagSchluessel } from './kalender.js';

export const STRECKE = 21.0975;
export const GIPFEL = 19;            // längster Lauf vor dem Rennen, etwa drei Wochen davor
const FRISCH = 30;                   // so viele Tage zählt ein Lauf für die Steigerung
const UNBEKANNT = 6;                 // längster Lauf, wenn gar nichts bekannt ist
const LANG = 0.7;                    // ab diesem Anteil am längsten Lauf gilt ein Lauf als lang
const LEICHT = 0.75;                 // so lang ist der lange Lauf in einer leichteren Woche

const nurTag = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const ausTag = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t); };
const halb = x => Math.round(x * 2) / 2;
const abHalb = x => Math.floor(x * 2 + 1e-9) / 2;
const grenze = (x, a, b) => Math.min(b, Math.max(a, x));
export const tageSeit = (tag, jetzt = new Date()) => Math.round((nurTag(jetzt) - ausTag(tag)) / 86400000);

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
// So lange dauert es ungefähr: nach den letzten fünf Läufen, sonst nach der Zielzeit. Auf fünf Minuten aufgerundet.
export function dauer(km, e, laeufe = []) {
  const eigene = laeufe.filter(l => l.minuten).slice(-5).map(l => l.minuten * 60 / l.km).sort((a, b) => a - b);
  return Math.ceil(km * (eigene[Math.floor(eigene.length / 2)] ?? tempo(e)?.locker[1] ?? 435) / 300) * 5;
}

/* ---------- Was heute passt ---------- */

const kmText = km => `${alsKm(Math.round(km * 10) / 10)} km`;
const vorTagen = n => (n === 1 ? 'Gestern' : `Vor ${n} Tagen`);

// Was die eingetragenen Läufe über heute sagen: letzter Lauf, letzter langer Lauf und wie weit es höchstens gehen sollte.
export function form(e, laeufe, jetzt = new Date()) {
  const war = laeufe.map(l => ({ ...l, seit: tageSeit(l.datum, jetzt) })).filter(l => l.seit >= 0).sort((a, b) => a.seit - b.seit);
  const alle = [...war, ...(e.laengster ? [{ km: e.laengster, seit: e.laengsterAm ? Math.max(0, tageSeit(e.laengsterAm, jetzt)) : 0 }] : [])];
  const weitester = l => Math.max(0, ...l.map(x => x.km)), jemals = weitester(alle);
  // Nach langer Pause zählt der alte Bestwert nur noch zum Teil.
  const basis = weitester(alle.filter(l => l.seit <= FRISCH)) || (jemals ? Math.max(Math.min(5, jemals), 0.7 * jemals) : UNBEKANNT);
  const lang = war.find(l => l.km >= LANG * basis), letzter = war[0];
  // Volle lange Läufe der letzten gut drei Wochen, je Woche einer. Nach dreien ist eine leichtere Woche dran.
  const volle = [];
  for (const l of war) if (l.seit <= 24 && l.km >= 0.8 * basis && (!volle.length || l.seit - volle.at(-1) >= 4)) volle.push(l.seit);
  return {
    basis, bekannt: alle.length > 0, hoechstens: basis * 1.1, letzter,
    kmZuletzt: letzter ? war.filter(l => l.seit === letzter.seit).reduce((a, l) => a + l.km, 0) : 0,
    seit: letzter?.seit ?? null, seitLang: lang?.seit ?? null, kmLang: lang?.km ?? 0,
    seitZuegig: war.find(l => l.art === 'zuegig')?.seit ?? null,
    leichteWoche: volle.length >= 3, inZweiWochen: war.filter(l => l.seit <= 14).length,
  };
}

// Wofür die eigenen Läufe reichen: Formel von Riegel, T2 = T1 · (D2 / D1)^1,06, für die drei schnellsten ab 8 km der letzten 60 Tage.
// Liefert { von, bis } in Minuten oder null. Trainingsläufe sind selten am Limit, darum ist das eher vorsichtig.
export function prognose(laeufe, jetzt = new Date()) {
  const zeiten = laeufe.filter(l => l.minuten && l.km >= 8 && tageSeit(l.datum, jetzt) >= 0 && tageSeit(l.datum, jetzt) <= 60)
    .map(l => l.minuten * (STRECKE / l.km) ** 1.06).sort((a, b) => a - b).slice(0, 3);
  return zeiten.length < 3 ? null : { von: Math.round(zeiten[0]), bis: Math.round(zeiten[2]) };
}

const tempoKm = tage => (tage < 14 ? 2 : tage < 35 ? 5 : tage < 56 ? 4 : tage < 84 ? 3 : 2);

// Liefert { satz, laeufe: [{ art, km, tempoKm? }] }, der beste Vorschlag steht vorn. Ohne Läufe heißt: heute lieber nicht.
export function empfehlung(e, laeufe, jetzt = new Date()) {
  const f = form(e, laeufe, jetzt), d = tageBis(e.rennen, jetzt), vor = d !== null && d >= 0 ? d : null, danach = d !== null && d < 0 && d >= -14 ? -d : null;
  if (vor === 0) return { satz: 'Heute ist dein Halbmarathon. Viel Erfolg!', laeufe: [] };
  const ruhe = f.seit ?? 99, seitLang = f.seitLang ?? 99, zuviel = f.letzter?.gefuehl === 'zuviel' && ruhe <= 7, eingerostet = f.seit !== null && f.seit > 14;
  const deckel = Math.max(abHalb(f.hoechstens), abHalb(f.basis), 1);

  const wochen = vor === null ? 0 : Math.max(1, Math.round((vor - 21) / 7)), leicht = f.leichteWoche && (vor === null || vor > 35);
  let weit;
  if (zuviel) weit = 0.7 * f.basis;
  else if (eingerostet) weit = 0.8 * f.basis;
  else if (vor !== null && vor <= 21) weit = f.basis * (vor > 14 ? 0.8 : 0.6);
  else if (leicht) weit = LEICHT * f.basis;
  // Jede vierte Woche ist leichter, in den übrigen muss es deshalb etwas schneller vorangehen.
  else if (vor !== null) weit = Math.min(GIPFEL, f.basis + Math.max(0, GIPFEL - f.basis) / Math.max(1, wochen - Math.floor(wochen / 4)));
  else weit = f.basis < 15 ? f.basis + 0.5 : f.basis;
  if (f.seitLang > 16) weit = Math.min(weit, f.basis);                           // nach längerer Pause erst dieselbe Länge wiederholen
  const lang = { art: 'lang', km: Math.min(halb(weit), deckel) };
  const locker = { art: 'locker', km: Math.min(grenze(halb(f.basis * 0.6), 4, 9), deckel) };
  const kurz = { art: 'kurz', km: Math.min(grenze(halb(f.basis * 0.4), 3, 6), deckel) };
  const zuegig = vor !== null && { art: 'zuegig', km: Math.min(tempoKm(vor) + 3, deckel), tempoKm: Math.max(1, Math.min(tempoKm(vor), Math.floor(deckel) - 3)) };

  const langGeht = ruhe >= 2 && seitLang >= 5 && danach === null && (vor === null || vor > 7);
  // Wer nur zweimal pro Woche läuft, hat zwei Tage nach dem langen Lauf die einzige Gelegenheit für Tempo. Dann nur jede zweite Woche.
  const zweimal = f.inZweiWochen <= 4 && seitLang === 2 && f.kmLang <= 16 && (f.seitZuegig ?? 99) >= 12;
  const zuegigGeht = zuegig && f.bekannt && ruhe >= 2 && (seitLang >= 3 || zweimal) && (f.seitZuegig ?? 99) >= 6 && !zuviel && !eingerostet && vor >= 4 && vor <= 112 && deckel >= 5;
  const antwort = (satz, ...laeufe) => ({ satz, laeufe: laeufe.filter((l, i) => l && laeufe.findIndex(x => x && x.km === l.km) === i) });

  if (danach !== null) return antwort(danach <= 3 ? 'Dein Halbmarathon ist gerade vorbei. Erhol dich noch, frühestens nach ein paar Tagen passt ein kurzer Lauf.' : 'Nach dem Halbmarathon geht es ruhig wieder los.', ...(danach <= 3 ? [] : danach <= 7 ? [kurz] : [locker, kurz]));
  if (vor !== null && vor <= 2) return antwort(`${vor === 1 ? 'Morgen' : 'Übermorgen'} ist dein Halbmarathon. Ruh dich heute aus.`);
  if (ruhe === 0) return antwort(`Du bist heute schon ${kmText(f.kmZuletzt)} gelaufen. Mehr muss nicht sein. Wenn doch, dann nur kurz.`, kurz);
  if (ruhe === 1) return antwort(`Gestern bist du ${kmText(f.kmZuletzt)} gelaufen. Heute reicht ein kurzer Lauf, oder du machst Pause.`, kurz, locker);
  if (vor !== null && vor <= 7) return antwort(`Noch ${vor} Tage bis zum Halbmarathon. Jetzt geht es nur noch darum, locker zu bleiben.`, zuegigGeht && zuegig, kurz);
  if (zuviel) return antwort('Dein letzter Lauf war dir zu viel. Lauf heute ruhig und nicht so weit.', locker, kurz, langGeht && lang);
  if (eingerostet) return antwort(`Dein letzter Lauf ist ${ruhe} Tage her. Fang locker wieder an.`, locker, langGeht && lang, kurz);
  if (!f.bekannt) return antwort('Die App kennt deine Läufe noch nicht und fängt deshalb vorsichtig an.', locker, lang, kurz);
  if (langGeht && seitLang >= 6) {
    return antwort(vor !== null && vor <= 21 ? `Noch ${vor} Tage bis zum Halbmarathon. Die langen Läufe werden jetzt kürzer, damit du ausgeruht startest.`
      : leicht ? 'Nach drei Wochen mit langen Läufen ist jetzt eine leichtere Woche dran. So kannst du dich erholen und danach weiter steigern.'
      : f.seitLang !== null ? `Dein letzter langer Lauf ist ${seitLang} Tage her. Heute passt wieder einer.` : 'Heute passt ein langer Lauf. Einer pro Woche reicht.', lang, locker, kurz);
  }
  const zuletzt = seitLang <= 6 ? `${vorTagen(seitLang)} bist du ${kmText(f.kmLang)} gelaufen.` : `Dein letzter Lauf ist ${ruhe} Tage her.`;
  if (zuegigGeht && !langGeht) return antwort(`${zuletzt} Heute passt ein Lauf mit etwas Tempo.`, zuegig, locker, kurz);
  return antwort(`${zuletzt} Heute passt ein lockerer Lauf.`, locker, langGeht && lang, kurz);
}

export const TITEL = { lang: 'Langer Lauf', locker: 'Lockerer Lauf', kurz: 'Kurzer Lauf', zuegig: 'Zügiger Lauf' };
export function beschreibung(l, e) {
  const t = tempo(e), spanne = t ? ` ${t.locker.map(alsTempo).join(' bis ')} pro km sind genug.` : '';
  return {
    lang: `Ruhig, du solltest dich noch unterhalten können.${spanne}`,
    locker: `Ganz locker, ohne auf die Zeit zu achten.${spanne}`,
    kurz: 'Für müde Beine oder wenig Zeit.',
    zuegig: `2 km einlaufen, ${l.tempoKm ?? 2} km ${t ? `im Zieltempo (${alsTempo(t.ziel)} pro km)` : 'zügig'}, den Rest auslaufen.`,
  }[l.art] ?? '';
}

// Beinübungen passen nicht an einem Lauftag und nicht am Tag nach einem langen Lauf.
export function beineRuhen(e, laeufe, vorgemerkt, jetzt = new Date()) {
  const f = form(e, laeufe, jetzt);
  return vorgemerkt?.datum === tagSchluessel(jetzt) || f.seit === 0 || (f.seitLang === 1 && f.kmLang >= 8);
}
