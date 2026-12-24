import { UEBUNGEN, NACKENPAUSE } from './uebungen.js';
import * as P from './plan.js';
import * as S from './speicher.js';
import * as K from './kalender.js';
import * as L from './laufplan.js';
import * as W from './strecken.js';
import { Ton } from './ton.js';
import { starteAblauf } from './ablauf.js';
import { diagramm, minikurve } from './diagramm.js';
import { esc, film, filmListe, setzeArt, wechsleArt, ARTEN, TAGE, TAGE_LANG } from './html.js';

const app = document.getElementById('app'), leiste = document.getElementById('leiste');
let z = S.lade(), seite = 'heute', kurz = false, probe = null, meldung = '';
const sichern = () => S.sichere(z);
const tagText = d => new Date(d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' });
const liste = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} und ${a.at(-1)}`);

const BEREICHE = [['heute', 'Heute'], ['laufen', 'Laufen'], ['uebungen', 'Übungen'], ['verlauf', 'Verlauf'], ['einstellungen', 'Einstellungen']];
function zeige(neu, oben = true) {
  probe?.ende(); probe = null;
  setzeArt(z.einstellungen.film);
  seite = neu;
  leiste.hidden = false;
  leiste.innerHTML = BEREICHE.map(([id, n]) => `<button data-seite="${id}"${id === seite ? ' aria-current="page"' : ''}>${n}</button>`).join('');
  app.innerHTML = `<div class="seite">${({ heute, laufen, uebungen, verlauf, einstellungen })[seite]()}</div>`;
  meldung = '';
  if (oben) scrollTo(0, 0);
}
// Der Laufplan zählt ab dem Tag, an dem das Rennen eingetragen wurde.
function startePlan(neu = false) {
  const e = z.einstellungen;
  if (!e.rennen) e.laufStart = null; else if (neu || !e.laufStart) e.laufStart = K.tagSchluessel(new Date());
}
const laufplan = () => L.laufplan(z.einstellungen, z.laeufe);
const training = () => P.baueTraining({ einstellungen: z.einstellungen, staende: z.staende, verlauf: z.verlauf, minuten: kurz ? 10 : z.einstellungen.minuten });

/* ---------- Heute ---------- */

function wochenleiste() {
  const e = z.einstellungen, jetzt = new Date(), start = P.wochenstart(jetzt);
  const erledigt = P.inDieserWoche(z.verlauf, jetzt).map(v => P.wochentag(new Date(v.datum)));
  const plan = P.krafttage(e), lp = laufplan(), offen = lp && L.abgleich(lp.wochen[lp.aktuell], z.laeufe).plan.filter(l => !l.gelaufen), gelaufen = L.proTag(z.laeufe);
  return `<ol class="woche">${TAGE.map((t, i) => {
    const tag = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), rennen = K.tagSchluessel(tag) === e.rennen;
    const war = gelaufen.find(l => l.datum === K.tagSchluessel(tag)), soll = offen?.find(l => l.tag === K.tagSchluessel(tag));
    const lauf = war ? `<b>${L.alsKm(Math.round(war.km * 10) / 10)} km</b>` : rennen ? 'Rennen' : lp ? (soll ? `${soll.art === 'lang' ? 'Lang<br>' : ''}${L.alsKm(soll.km)} km` : '')
      : e.langerLauf === i ? 'Langer Lauf' : e.lauftage.includes(i) ? 'Lauf' : '';
    const geplant = plan.includes(i) && !P.laufphase(e, tag)?.pause;
    const kraft = erledigt.includes(i) ? 'Fertig' : geplant ? 'Kraft' : '';
    return `<li class="${erledigt.includes(i) ? 'fertig' : geplant ? 'plan' : ''}${i === P.wochentag(jetzt) ? ' heute' : ''}"><b>${t}</b><span>${kraft}</span><span>${lauf}</span></li>`;
  }).join('')}</ol>`;
}

// Rund um den Halbmarathon: was die App gerade anders macht.
function laufHinweis(phase) {
  const tage = P.tageBis(z.einstellungen.rennen, new Date());
  if (tage === null || tage > 28 || tage < -14) return '';
  const noch = tage === 1 ? 'Morgen ist dein Halbmarathon.' : `Noch ${tage} Tage bis zu deinem Halbmarathon.`;
  const text = !phase ? `${noch} Zwei Wochen vorher wird das Krafttraining kürzer.` : {
    kuerzer: `${noch} Das Krafttraining ist jetzt höchstens 15 Minuten lang und lässt die Beine aus.`,
    kurz: `${noch} Jetzt reichen 10 Minuten für den Oberkörper.`,
    ruhe: `${noch} Lass das Krafttraining bis dahin aus.`,
    heute: 'Heute ist dein Halbmarathon. Viel Erfolg!',
    erholung: 'Dein Halbmarathon ist gerade vorbei. Erhol dich noch ein paar Tage ohne Krafttraining.',
    wiederda: 'Nach dem Halbmarathon geht es leicht wieder los: 10 Minuten für den Oberkörper.',
    aufbau: 'Das Training baut sich nach dem Halbmarathon wieder auf: höchstens 15 Minuten, noch ohne Beine.',
  }[phase.art];
  return `<p class="hinweis">${text}</p>`;
}
// Höchstens eine Erinnerung auf einmal, sonst wird die Startseite zur Aufgabenliste.
function erinnerung() {
  const kalender = kalenderHinweis();
  if (kalender || !S.sicherungFaellig(z)) return kalender;
  const wochen = z.gesichert ? Math.floor((Date.now() - new Date(z.gesichert)) / (7 * 86400000)) : 0;
  return `<div class="hinweis"><p>${wochen ? `Deine letzte Sicherung ist ${wochen} Wochen alt.` : 'Deine Trainings sind noch nirgends gesichert.'} Geht das iPhone verloren, sind sie sonst weg.</p><button data-tu="ausgeben">Sichern</button> <button data-tu="spaeter">Später</button></div>`;
}

function heute() {
  const t = training(), n = P.inDieserWoche(z.verlauf, new Date()).length, e = z.einstellungen, phase = P.laufphase(e), mahnung = erinnerung(), rennen = laufHinweis(phase), lauf = laufHeute();
  const nackenKnopf = '<button data-tu="nacken">Nackenpause, 3 Minuten</button>';
  const frei = !phase?.pause && !z.laufend && !P.krafttage(e).includes(P.wochentag(new Date()));
  const zeile = u => {
    const st = P.standVon(z.staende, u.id), s = P.stufeVon(u.id, st), d = UEBUNGEN[u.id];
    return `<li><button data-uebung="${u.id}"><span><b>${esc(d.name)}</b><br>${esc(s.name)}</span><span>${st.getestet ? `${u.saetze} × ${st.ziel}${d.zeit ? ' s' : ''}` : `${u.saetze} ${u.saetze === 1 ? 'Satz' : 'Sätze'}`}</span></button></li>`;
  };
  return `
    <h1 class="gross">${phase?.pause ? 'Heute ist<br>Trainingspause' : `Training ${t.typ}<br>${Math.round(t.dauer / 60)} Minuten`}</h1>
    ${phase?.pause ? '' : `<p>${n >= e.proWoche ? 'Dein Wochenziel ist geschafft. Ein weiteres Training ist möglich, aber nicht nötig.' : `${n} von ${e.proWoche} Trainings diese Woche geschafft.`}</p>`}
    ${wochenleiste()}
    ${rennen}
    ${lauf}
    ${frei && !mahnung && !rennen && !lauf ? `<div class="hinweis"><p>Heute ist kein Krafttraining geplant. Lust auf ein paar lockere Bewegungen?</p>${nackenKnopf}</div>` : ''}
    ${mahnung}
    ${z.laufend ? '<div class="hinweis"><p>Ein Training ist noch offen.</p><button data-tu="fortsetzen">Fortsetzen</button> <button data-tu="verwerfen">Verwerfen</button></div>' : ''}
    ${e.minuten > 10 && !phase ? `<label class="schalter"><input type="checkbox" data-tu="kurz"${kurz ? ' checked' : ''}> Heute nur 10 Minuten</label>` : ''}
    ${phase?.pause ? '<button data-tu="vorbereiten">Trotzdem 10 Minuten trainieren</button>' : `<ul class="plan">${t.uebungen.map(zeile).join('')}</ul>`}
    ${phase?.pause || (frei && !mahnung && !rennen && !lauf) ? '' : nackenKnopf}
    <div class="unten">${phase?.pause ? '<button class="haupt" data-tu="nacken">Nackenpause, 3 Minuten</button>' : '<button class="haupt" data-tu="vorbereiten">Training starten</button>'}</div>`;
}

/* ---------- Laufen ---------- */

const GEFUEHL = [['leicht', 'leicht'], ['gut', 'genau richtig'], ['zuviel', 'zu viel']];
const kmText = km => `${L.alsKm(km)}\u00a0km`;
const zeitText = min => (min < 60 ? `${min} min` : `${L.alsZeit(min)} h`);

function laufHeute() {
  const p = laufplan(), heute = K.tagSchluessel(new Date());
  const l = p && L.abgleich(p.wochen[p.aktuell], z.laeufe).plan.find(x => x.tag === heute && x.art !== 'rennen');
  return l && !l.gelaufen ? `<div class="hinweis"><p><b>Heute: ${L.TITEL[l.art]}, ${kmText(l.km)}</b><br>${L.beschreibung(l)}</p>${streckenKnopf(l, wochenStrecken(p).get(l.tag))}<button data-laufneu="${heute}">Lauf eintragen</button></div>` : '';
}
// Vorschlag für jeden Lauf dieser Woche, nach Tag.
function wochenStrecken(p) {
  const l = p.wochen[p.aktuell].laeufe;
  return new Map(z.strecken ? W.vorschlaege(z.strecken, l, p.aktuell, z.einstellungen.startort).map((s, i) => [l[i].tag, s]) : []);
}
const streckenKnopf = (l, s) => (s ? `<button class="strecke" data-strecke="${s.id}" data-km="${l.km}">Strecke: ${esc(s.name)}, ${kmText(s.km)}${s.zusatz ? ` (${esc(s.zusatz)})` : ''}</button>` : '');

function laufen() {
  const e = z.einstellungen, p = laufplan(), t = L.tempo(e);
  const laeufe = z.laeufe.map((l, i) => ({ ...l, i })).reverse();
  return `<h1 class="gross">${p ? `Laufwoche ${p.aktuell + 1}<br>von ${p.wochen.length}` : 'Laufen'}</h1>
    ${meldung ? `<p class="hinweis" role="status">${meldung}</p>` : ''}
    ${p ? laufwoche(p, t) : laufplanFehlt()}
    <button class="haupt" data-laufneu="">Lauf eintragen</button>
    ${p ? wegBisZumRennen(p) : ''}
    ${streckenBereich()}
    ${e.schulter ? '<h2>Schultern beim Laufen</h2><p>Lass die Schultern tief und die Hände locker, und schüttle die Arme alle paar Kilometer aus.</p><p class="hinweis warnung">Kommt der Schmerz vor allem bei Anstrengung und geht in Ruhe wieder weg, lass dein Herz ärztlich prüfen. Kommen Druck auf der Brust oder Atemnot dazu, ruf die 112.</p>' : ''}
    <h2>Deine Läufe</h2>
    ${laeufe.length ? `<ul class="plan">${laeufe.slice(0, 60).map(l => `<li><button data-lauf="${l.i}"><span><b>${tagText(`${l.datum}T12:00`)}</b><br>${zeitText(l.minuten)}, ${L.alsTempo(l.minuten * 60 / l.km)} pro km</span><span>${kmText(l.km)}</span></button></li>`).join('')}</ul>`
      : '<p>Trage deine Läufe nach dem Laufen ein. Kilometer und Zeit stehen in Apple Fitness.</p>'}`;
}
function laufplanFehlt() {
  const d = P.tageBis(z.einstellungen.rennen, new Date());
  return `<p>${d !== null && d < 0 ? 'Dein Halbmarathon ist vorbei. Für einen neuen Plan trägst du das nächste Datum ein.' : 'Mit dem Datum deines Halbmarathons und deinen Lauftagen macht dir die App einen Laufplan.'}</p><button data-tu="laufplan">Laufplan einrichten</button>`;
}
function laufwoche(p, t) {
  const w = p.wochen[p.aktuell], a = L.abgleich(w, z.laeufe), touren = wochenStrecken(p), heute = K.tagSchluessel(new Date());
  const grund = w.zuviel ? 'Letzte Woche war dir ein Lauf zu viel. Deshalb ist diese Woche leichter.' : { leicht: 'Eine leichte Woche, damit sich dein Körper erholt.', kuerzer: 'Ab jetzt wird es weniger, damit du ausgeruht an den Start gehst.', rennen: 'Rennwoche: nur noch kurz bewegen, die letzten zwei Tage ist Pause.' }[w.art] ?? '';
  return `<p>${p.tage ? `Noch ${p.tage} ${p.tage === 1 ? 'Tag' : 'Tage'} bis zum Halbmarathon.` : 'Heute ist dein Halbmarathon. Viel Erfolg!'}${t ? ` Für ${L.alsZeit(z.einstellungen.zielzeit)} h läufst du im Schnitt ${L.alsTempo(t.ziel)} pro km.` : ''}${grund ? ` ${grund}` : ''}</p>
    <ul class="plan laufwoche">${a.plan.map(l => `<li class="${l.gelaufen ? 'geschafft' : ''}"><button data-laufneu="${l.tag > heute ? '' : l.tag}"${l.gelaufen ? ' disabled' : ''}><span><b>${TAGE_LANG[P.wochentag(new Date(`${l.tag}T12:00`))]}: ${L.TITEL[l.art]}</b><br>${l.gelaufen ? `Geschafft: ${kmText(l.gelaufen.km)} in ${zeitText(l.gelaufen.minuten)}` : `${L.beschreibung(l)}${t && ['lang', 'locker'].includes(l.art) ? ` ${t.locker.map(L.alsTempo).join(' bis ')} pro km.` : ''}`}</span><span>${kmText(l.km)}</span></button>${l.gelaufen ? '' : streckenKnopf(l, touren.get(l.tag))}</li>`).join('')}</ul>`;
}
// Balken je Woche: der längste Lauf. Vergangene Wochen zeigen, was wirklich gelaufen wurde.
function wegBisZumRennen(p) {
  const zeile = (w, i) => {
    const ende = p.wochen[i + 1]?.montag ?? '9999', echt = Math.max(0, ...z.laeufe.filter(l => l.datum >= w.montag && l.datum < ende).map(l => l.km));
    const war = i < p.aktuell ? echt : echt >= 0.8 * w.lang ? echt : 0, km = i < p.aktuell ? echt : war || w.lang;
    const name = i < p.aktuell && !echt ? 'kein Lauf' : `${kmText(Math.round(km * 10) / 10)}`;
    return `<li class="${war ? 'war' : ''}${w.jetzt ? ' jetzt' : ''}"><span>${new Date(`${w.montag}T12:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}</span><i style="width:${(km / 21.1 * 100).toFixed(1)}%"></i><b>${name}</b><small>${w.art === 'rennen' ? 'Rennen' : w.art === 'leicht' && i >= p.aktuell ? 'leicht' : ''}</small></li>`;
  };
  return `<h2>Dein Weg zum Halbmarathon</h2><p>Der längste Lauf jeder Woche. Dunkel ist gelaufen, hell ist geplant.</p>
    <ol class="weg">${p.wochen.map(zeile).join('')}</ol>
    <p class="klein">Der Plan richtet sich nach deinen eingetragenen Läufen. Kein Lauf wird mehr als 10 % länger als der längste der letzten 30 Tage, denn größere Sprünge führen häufiger zu Verletzungen.</p>`;
}

function streckenBereich() {
  if (!z.strecken) return '<h2>Strecken</h2><p>Mit einer Streckendatei schlägt dir die App zu jedem Lauf eine passende Runde mit Karte vor.</p><label class="knopf">Streckendatei einlesen<input type="file" accept="application/json,.json" data-tu="einlesen"></label>';
  const orte = W.starts(z.strecken);
  return `<h2>Strecken</h2>${orte.length > 1 ? auswahl('startort', 'Wo startest du?', [[null, 'egal'], ...orte.map(o => [o, esc(o) + (W.zusatzAb(z.strecken, o) ? ` (${esc(W.zusatzAb(z.strecken, o))})` : '')])], z.einstellungen.startort) : ''}<button data-tu="strecken">Alle ${z.strecken.strecken.length} Strecken ansehen</button>`;
}
const streckenListe = (s, km = '') => `<ul class="plan">${s.map(x => `<li><button data-strecke="${x.id}" data-km="${km}"><span><b>${esc(x.name)}</b><br>Start: ${esc(x.start)}${x.zusatz ? `, ${esc(x.zusatz)}` : ''}</span><span>${kmText(x.km)}</span></button></li>`).join('')}</ul>`;
function alleStrecken() {
  leiste.hidden = true;
  app.innerHTML = `<div class="seite"><button class="zurueck" data-seite="laufen">Zurück</button><h1 class="gross">Strecken</h1>
    ${W.starts(z.strecken).map(o => `<h2>Start: ${esc(o)}</h2><ul class="plan">${z.strecken.strecken.filter(s => s.start === o).sort((a, b) => a.km - b.km).map(s => `<li><button data-strecke="${s.id}" data-km=""><span><b>${esc(s.name)}</b>${s.zusatz ? `<br>${esc(s.zusatz)}` : ''}</span><span>${kmText(s.km)}</span></button></li>`).join('')}</ul>`).join('')}</div>`;
  scrollTo(0, 0);
}
function strecke(id, km) {
  const s = z.strecken.strecken.find(x => x.id === id), teile = W.rennteile(s), andere = km ? W.passende(z.strecken, km).filter(x => x.id !== id).slice(0, 5) : [];
  leiste.hidden = true;
  app.innerHTML = `<div class="seite"><button class="zurueck" ${km ? `data-seite="${seite}"` : 'data-tu="strecken"'}>Zurück</button>
    <h1 class="gross">${esc(s.name)}</h1><p>${kmText(s.km)}${km ? `, geplant sind ${kmText(km)}` : ''}. Start: ${esc(s.stationen[0]?.name ?? s.start)}</p>${s.zusatz ? `<p><b>${esc(s.zusatz[0].toUpperCase() + s.zusatz.slice(1))}</b></p>` : ''}
    ${W.karte(z.strecken, s)}
    <ol class="stationen">${s.stationen.map(o => `<li><span>${esc(o.name)}</span><b>${o.km ? kmText(o.km) : 'Start'}</b></li>`).join('')}</ol>
    ${s.ufer >= 0.1 ? `<p>Davon führen ${kmText(Math.round(s.km * s.ufer * 10) / 10)} direkt am Wasser entlang.</p>` : ''}
    ${teile ? `<p>Vom Halbmarathon lernst du dabei Kilometer ${teile} kennen.</p>` : ''}
    ${z.strecken.hinweis ? `<p class="klein">${esc(z.strecken.hinweis)}</p>` : ''}
    ${andere.length ? `<h2>Andere Strecken für ${kmText(km)}</h2>${streckenListe(andere, km)}` : ''}</div>`;
  scrollTo(0, 0);
}

let entwurf = null;
function laufFormular(index, tag = '') {
  leiste.hidden = true;
  const alt = index === null ? null : z.laeufe[index], heute = K.tagSchluessel(new Date());
  entwurf = { index, gefuehl: alt?.gefuehl ?? 'gut' };
  app.innerHTML = `<div class="seite"><button class="zurueck" data-seite="${seite}">Zurück</button>
    <h1 class="gross">${alt ? 'Lauf ändern' : 'Lauf eintragen'}</h1>
    <div><label class="uhrzeit"><span>Tag</span><input type="date" id="laufTag" value="${alt?.datum ?? (tag || heute)}" max="${heute}" required></label>
    <label class="uhrzeit"><span>Kilometer</span><input id="laufKm" type="text" inputmode="decimal" autocomplete="off" value="${alt ? L.alsKm(alt.km) : ''}"></label>
    <div class="uhrzeit"><span>Trainingszeit</span><span class="dauer"><label><input id="laufStd" type="text" inputmode="numeric" autocomplete="off" value="${alt ? Math.floor(alt.minuten / 60) : ''}" placeholder="0"> h</label><label><input id="laufMin" type="text" inputmode="numeric" autocomplete="off" value="${alt ? alt.minuten % 60 : ''}"> min</label></span></div></div>
    <fieldset><legend>Wie war der Lauf?</legend><div class="wahl">${GEFUEHL.map(([w, n]) => `<button data-gefuehl="${w}" aria-pressed="${w === entwurf.gefuehl}">${n}</button>`).join('')}</div><p>Bei „zu viel“ macht der Plan die nächste Woche leichter.</p></fieldset>
    <p class="hinweis warnung" id="laufFehler" role="alert" hidden></p>
    <button class="haupt" data-tu="lauf-speichern">Speichern</button>
    ${alt ? '<button class="weh" data-tu="lauf-loeschen">Lauf löschen</button>' : ''}</div>`;
  scrollTo(0, 0);
}
const zahlAus = s => (/^\d+([.,]\d+)?$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : s.trim() === '' ? 0 : NaN);
function speichereLauf() {
  const wert = id => document.getElementById(id).value, datum = wert('laufTag'), km = zahlAus(wert('laufKm')), minuten = Math.round(zahlAus(wert('laufStd')) * 60 + zahlAus(wert('laufMin')));
  const fehler = !/^\d{4}-\d\d-\d\d$/.test(datum) || datum > K.tagSchluessel(new Date()) ? 'Wähle einen Tag, der nicht in der Zukunft liegt.'
    : !(km >= 0.1 && km <= 100) ? 'Trage die Kilometer ein, zum Beispiel 7,5.'
    : !(minuten >= 1 && minuten <= 1200) ? 'Trage die Trainingszeit ein, zum Beispiel 0 h und 52 min.'
    : minuten / km < 2.5 || minuten / km > 20 ? 'Kilometer und Zeit passen nicht zusammen. Schau noch einmal nach.' : '';
  if (fehler) { const f = document.getElementById('laufFehler'); f.textContent = fehler; f.hidden = false; return; }
  const neu = { datum, km: Math.round(km * 100) / 100, minuten, gefuehl: entwurf.gefuehl };
  if (entwurf.index !== null) z.laeufe.splice(entwurf.index, 1);
  z.laeufe = [...z.laeufe, neu].sort((a, b) => a.datum.localeCompare(b.datum));
  sichern();
  const p = laufplan(), t = L.tempo(z.einstellungen), schnitt = minuten * 60 / neu.km;
  const geplant = p && p.wochen.flatMap(w => L.abgleich(w, z.laeufe).plan).find(l => l.gelaufen?.datum === datum);
  meldung = `${kmText(neu.km)} in ${zeitText(minuten)}, das sind ${L.alsTempo(schnitt)} pro km.${neu.gefuehl === 'zuviel' && p ? ' Die nächste Woche wird leichter.'
    : t && geplant && ['lang', 'locker'].includes(geplant.art) && !geplant.tempoKm && schnitt < t.locker[0] - 15 ? ' Das war schneller als geplant. Ruhige Läufe dürfen langsam sein, dann bleibt mehr Kraft für die langen.' : ''}`;
  zeige('laufen');
}

/* ---------- Kalender ---------- */

const langerTag = s => new Date(`${s}T12:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const naechsteWoche = () => K.woche(z.einstellungen, P.krafttage(z.einstellungen), new Date(), z.kalenderBis,
  tag => { const p = P.laufphase(z.einstellungen, tag); return p?.pause ? 0 : Math.min(z.einstellungen.minuten, p?.hoechstens ?? 99); }, laeufeAm());
function laeufeAm() {
  const alle = laufplan()?.wochen.flatMap(w => w.laeufe).filter(l => l.art !== 'rennen');
  return alle && (tag => alle.filter(l => l.tag === K.tagSchluessel(tag)).map(l => ({ art: l.art === 'locker' ? 'lauf' : l.art, km: l.km, minuten: L.dauer(l.km, z.einstellungen) })));
}

// Erinnert erst wieder, wenn der letzte eingetragene Tag da ist.
function kalenderHinweis() {
  if (!z.einstellungen.kalender || (z.kalenderBis && z.kalenderBis > K.tagSchluessel(new Date()))) return '';
  return `<div class="hinweis"><p>${z.kalenderBis === K.tagSchluessel(new Date()) ? 'Heute endet die Woche in deinem Kalender.' : 'Für die nächsten sieben Tage steht noch nichts in deinem Kalender.'}</p><button data-tu="kalender">Woche in den Kalender</button></div>`;
}
function kalenderAnsicht() {
  leiste.hidden = true;
  const { ab, bis, termine } = naechsteWoche(), e = z.einstellungen, doppelt = K.ueberschneidungen(termine);
  const adresse = `${new URL('kalender.html', location.href)}#${K.packe(termine, e.erinnerung)}`;
  // In der App vom Home-Bildschirm nimmt der iPhone-Kalender keine Dateien an, in Safari schon.
  const ziel = navigator.standalone ? `x-safari-${adresse}` : adresse;
  app.innerHTML = `<div class="seite"><button class="zurueck" data-seite="${seite}">Zurück</button>
    <h1 class="gross">Deine Woche</h1>
    <p>${langerTag(ab)} bis ${langerTag(bis)}. ${e.erinnerung === null ? 'Ohne Erinnerung.' : `Erinnerung ${e.erinnerung < 60 ? `${e.erinnerung} Minuten` : e.erinnerung === 60 ? 'eine Stunde' : 'zwei Stunden'} vorher.`}</p>
    ${K.liste(termine)}
    ${doppelt.length ? `<p class="hinweis warnung">Am ${doppelt[0].start.toLocaleDateString('de-DE', { weekday: 'long' })} überschneiden sich zwei Trainings. Ändere in den Einstellungen Tag oder Uhrzeit.</p>` : ''}
    <a class="knopf haupt" id="nachSafari" href="${esc(ziel)}"${navigator.standalone ? '' : ' target="_blank" rel="noopener"'}>Weiter in Safari</a>
    <p>Tippe dort auf „In den Kalender“ und dann auf „Alle hinzufügen“. Komm danach hierher zurück.</p>
    <div class="hinweis" id="geklappt" hidden><p><b>Stehen die Termine jetzt im Kalender?</b></p>
      <button data-tu="kalender-ja" data-bis="${bis}">Ja</button> <button data-tu="kalender-nein">Nein</button>
      <div id="hilfe" hidden><p>Kopiere den Link und füge ihn in Safari oben in die Adresszeile ein. Geh dort weiter wie beschrieben.</p><button data-tu="kopieren" data-link="${esc(adresse)}">Link kopieren</button></div></div>
    <button data-seite="einstellungen">Tage und Uhrzeiten ändern</button>
    ${z.kalenderBis && z.kalenderBis >= K.tagSchluessel(new Date()) ? `<button data-tu="kalender-neu">Eingetragene Woche neu anlegen</button><p>Bis ${langerTag(z.kalenderBis)} stehen schon Termine im Kalender. Hast du Tage oder Zeiten geändert, lösche dort zuerst die alten.</p>` : ''}</div>`;
  scrollTo(0, 0);
  document.getElementById('nachSafari').addEventListener('click', () => { document.getElementById('geklappt').hidden = false; });
}

function vorbereiten() {
  leiste.hidden = true;
  const t = training();
  const geraete = [...new Set(t.uebungen.map(u => P.stufeVon(u.id, P.standVon(z.staende, u.id)).geraet).filter(g => g !== 'kein Gerät'))];
  app.innerHTML = `<div class="seite">
    <h1 class="gross">Kurz vorbereiten</h1>
    <ul class="vorbereitung">
      <li><b>Bereitlegen</b><br>${esc(liste(geraete))}</li>
      <li><b>iPhone hinstellen</b><br>Hochkant anlehnen, etwa zwei Meter entfernt. Der Bildschirm bleibt an.</li>
      <li><b>Apple Watch</b><br>In der App „Training“ das Krafttraining starten. Dann stehen Puls und Kalorien in Apple Fitness.</li>
    </ul>
    ${z.einstellungen.schulter ? `<fieldset class="schmerz"><legend>Wie stark sind Schulter oder Nacken heute zu spüren?</legend>
      <div>${[...Array(11).keys()].map(i => `<button data-schmerz="${i}" aria-pressed="false">${i}</button>`).join('')}</div>
      <p>0 heißt gar nicht, 10 heißt unerträglich.</p></fieldset><p class="hinweis" id="rat" aria-live="polite" hidden></p>` : ''}
    <button class="haupt" data-tu="los">Los geht’s</button>
    <button data-tu="zurueck">Zurück</button></div>`;
  scrollTo(0, 0);
}
let schmerz = null;
function waehleSchmerz(k) {
  schmerz = Number(k.dataset.schmerz);
  app.querySelectorAll('[data-schmerz]').forEach(b => b.setAttribute('aria-pressed', b === k));
  const rat = document.getElementById('rat');
  rat.hidden = schmerz < 4;
  rat.textContent = schmerz >= 7 ? 'Das ist zu stark für Krafttraining. Lass das Training heute aus und geh spazieren. Bleibt es so, lass es ärztlich anschauen.'
    : schmerz >= 4 ? 'Trainiere heute vorsichtig: kleinere Bewegungen, und tippe nach dem Satz auf „Das tat weh“, wenn es schlimmer wird.' : '';
}

function los(fortsetzen = null) {
  const t = fortsetzen ? fortsetzen.training : training();
  const lauf = fortsetzen ? fortsetzen.lauf : null;
  if (!fortsetzen && z.einstellungen.schulter && schmerz !== null) z.beschwerden.push({ datum: new Date().toISOString(), wert: schmerz });
  schmerz = null;
  const ton = new Ton(z.einstellungen); ton.entsperre();
  leiste.hidden = true; document.body.classList.add('im-training');
  const raus = () => { document.body.classList.remove('im-training'); z.laufend = null; };
  starteAblauf({
    wurzel: app, training: t, ton, fortsetzen: lauf,
    merke: l => { z.laufend = { training: t, lauf: l }; sichern(); },
    abbruch: () => { raus(); sichern(); zeige('heute'); },
    fertig: l => { raus(); schliesseAb(t, l); },
  });
}

// Lockere Bewegungen mit derselben Führung wie beim Aufwärmen. Zählt nicht als Training.
function nackenpause() {
  const ton = new Ton(z.einstellungen); ton.entsperre();
  leiste.hidden = true; document.body.classList.add('im-training');
  const raus = () => { document.body.classList.remove('im-training'); zeige('heute'); };
  starteAblauf({ wurzel: app, training: { schritte: NACKENPAUSE }, ton, merke: () => {}, abbruch: raus, fertig: raus });
}

function schliesseAb(t, lauf) {
  const gruppen = new Map();
  for (const e of lauf.ergebnisse) gruppen.set(e.id, [...(gruppen.get(e.id) || []), e]);
  const aenderungen = [];
  for (const [id, saetze] of gruppen) {
    const r = P.steigere(id, P.standVon(z.staende, id), saetze, new Date(), !!P.laufphase(z.einstellungen));
    z.staende[id] = r.stand; aenderungen.push({ id, ...r });
  }
  const minuten = Math.max(1, Math.round(lauf.sekunden / 60));
  z.verlauf.push({ datum: new Date().toISOString(), typ: t.typ, minuten, uebungen: [...gruppen].map(([id, s]) => ({ id, stufe: s[0].stufe, geschafft: s.map(x => x.geschafft) })) });
  kurz = false; sichern();
  const urteil = z.einstellungen.schulter ? P.schmerzVerlauf(z.beschwerden) : { art: 'sammeln' };
  app.innerHTML = `<div class="seite">
    <h1 class="gross">Geschafft<br>${lauf.ergebnisse.length} ${lauf.ergebnisse.length === 1 ? 'Satz' : 'Sätze'} in ${minuten} min</h1>
    <p class="hinweis">Beende jetzt das Krafttraining auf deiner Apple Watch.</p>
    ${urteil.art === 'gleich' || urteil.art === 'schlechter' ? `<p class="hinweis warnung">${schmerzText(urteil)}</p>` : ''}
    <h2>Beim nächsten Mal</h2>
    <ul class="aenderungen">${aenderungen.map(a => `<li class="${a.richtung}"><b>${esc(UEBUNGEN[a.id].name)}</b><span>${esc(a.nachher)}</span><small>${esc(a.grund)}</small></li>`).join('')}</ul>
    <button class="haupt" data-seite="heute">Fertig</button></div>`;
  scrollTo(0, 0);
}

/* ---------- Übungen ---------- */

const GRUPPEN = { ruecken: 'Rücken', schulter: 'Schulter und Nacken', brust: 'Brust', arme: 'Arme', rumpf: 'Rumpf', beine: 'Beine' };
function uebungen() {
  return `<h1 class="gross">Übungen</h1><button data-tu="nacken">Nackenpause, 3 Minuten</button>${Object.entries(GRUPPEN).map(([g, n]) => `<h2>${n}</h2><ul class="plan">${Object.entries(UEBUNGEN).filter(([, u]) => u.gruppe === g).map(([id, u]) => {
    const st = P.standVon(z.staende, id);
    return `<li><button data-uebung="${id}"><span><b>${esc(u.name)}</b><br>${P.getauscht(id, z.einstellungen) === id ? esc(P.stufeVon(id, st).name) : `ersetzt durch ${esc(UEBUNGEN[P.getauscht(id, z.einstellungen)].name)}`}</span><span>Stufe ${st.stufe + 1} von ${u.stufen.length}</span></button></li>`;
  }).join('')}</ul>`).join('')}`;
}
function uebung(id) {
  const u = UEBUNGEN[id], st = P.standVon(z.staende, id), ruht = st.ruheBis && new Date(st.ruheBis) > new Date();
  app.innerHTML = `<div class="seite"><button class="zurueck" data-seite="${seite}">Zurück</button>
    <h1 class="gross">${esc(u.name)}</h1><p>${esc(u.muskeln)}</p>
    ${film(id, st.stufe)}
    <ol class="schritte">${u.schritte.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p><b>Achte darauf:</b> ${esc(u.achte)}</p>
    ${ruht ? `<p class="hinweis warnung">Pausiert bis ${tagText(st.ruheBis)}, weil sie wehtat. <button data-ruhe="${id}">Pause aufheben</button></p>` : ''}
    ${fortschritt(id)}
    <h2>Stufen</h2>
    <ol class="stufen">${u.stufen.map((s, i) => `<li class="${i === st.stufe ? 'jetzt' : i < st.stufe ? 'voll' : ''}"><button data-stufe="${i}" data-id="${id}" aria-pressed="${i === st.stufe}"><b>${esc(s.name)}</b><span>${esc(s.geraet)}, ${s.min} bis ${s.max} ${u.zeit ? 'Sekunden' : 'Wdh.'}</span></button></li>`).join('')}</ol>
    <p>Tippe auf eine Stufe, um sie selbst einzustellen.</p>
    ${tauschFeld(id)}</div>`;
  scrollTo(0, 0);
}

// Kurve einer Übung: Jede Linie ist der Anfang einer Stufe, dazwischen steigen die Wiederholungen.
function fortschritt(id) {
  const u = UEBUNGEN[id], k = P.kurve(id, z.verlauf);
  if (k.length < 2) return `<h2>Dein Fortschritt</h2><p>${k.length ? 'Ab dem zweiten Training mit dieser Übung siehst du hier deine Kurve.' : 'Hier siehst du deine Kurve, sobald du die Übung trainiert hast.'}</p>`;
  const von = Math.min(...k.map(p => p.stufe)), bis = Math.max(...k.map(p => p.stufe)) + 1, einheit = u.zeit ? 's' : 'Wdh.';
  return `<h2>Dein Fortschritt</h2>${diagramm({
    name: `Fortschritt bei ${u.name}`, von, bis, hoehe: 60 + 62 * (bis - von), rand: 50,
    linien: u.stufen.slice(von, bis).map((_, i) => ({ wert: von + i, text: `Stufe ${von + i + 1}` })),
    punkte: k.map(p => ({ ...p, text: `${p.best} ${einheit}, ${u.stufen[p.stufe].name}` })) })}
    <p>Gezeigt ist dein bester Satz. Erreicht die Kurve die nächste Linie, kommt die schwerere Stufe.</p>`;
}

// Wer steht gerade für wen im Plan?
function tauschFeld(id) {
  const e = z.einstellungen, fuer = Object.keys(e.tausch).filter(x => x !== id && P.getauscht(x, e) === id), statt = P.getauscht(id, e);
  const knopf = (von, zu, text) => `<button data-tausch="${von}" data-zu="${zu}" data-id="${id}">${esc(text)}</button>`;
  if (statt !== id) return `<h2>Übung tauschen</h2><p class="hinweis">Im Plan steht dafür gerade ${esc(UEBUNGEN[statt].name)}.</p>${knopf(id, '', `Wieder ${UEBUNGEN[id].name} nehmen`)}`;
  const andere = P.ersatzFuer(id, e).filter(x => !fuer.includes(x));
  return `${fuer.length ? `<h2>Übung tauschen</h2><p class="hinweis">Diese Übung ersetzt gerade ${esc(liste(fuer.map(x => UEBUNGEN[x].name)))}.</p>${fuer.map(x => knopf(x, '', `Wieder ${UEBUNGEN[x].name} nehmen`)).join('')}` : ''}
    ${andere.length ? `${fuer.length ? '' : '<h2>Übung tauschen</h2>'}<p>Passt dir die Übung nicht, tippe auf einen Ersatz:</p>${andere.map(x => knopf(id, x, UEBUNGEN[x].name)).join('')}` : ''}`;
}

/* ---------- Verlauf ---------- */

const schmerzText = u => ({
  sammeln: 'Nach etwa vier Wochen siehst du hier, ob es besser wird.',
  besser: 'Deine Beschwerden haben nachgelassen. Weiter so.',
  gleich: 'Nach sechs Wochen hat sich an deinen Beschwerden wenig geändert. Lass Schulter und Nacken ärztlich oder physiotherapeutisch anschauen.',
  schlechter: 'Deine Beschwerden haben zugenommen. Lass Schulter und Nacken ärztlich anschauen, bevor du steigerst.',
}[u.art]);

function kurvenListe() {
  const da = Object.keys(UEBUNGEN).map(id => [id, P.kurve(id, z.verlauf)]).filter(([, k]) => k.length > 1);
  if (!da.length) return '';
  return `<h2>Fortschritt</h2><ul class="plan kurven">${da.map(([id, k]) => {
    const u = UEBUNGEN[id], a = k[0], b = k.at(-1), stufen = b.stufe - a.stufe, mehr = b.best - a.best, einheit = u.zeit ? ' s' : ' Wdh.';
    const text = stufen ? `${Math.abs(stufen)} ${Math.abs(stufen) === 1 ? 'Stufe' : 'Stufen'} ${stufen > 0 ? 'schwerer' : 'leichter'}` : mehr ? `${Math.abs(mehr)}${einheit} ${mehr > 0 ? 'mehr' : 'weniger'}` : 'wie am Anfang';
    return `<li><button data-uebung="${id}"><span><b>${esc(u.name)}</b><br>${text}</span>${minikurve(k)}</button></li>`;
  }).join('')}</ul>`;
}
function verlauf() {
  const v = [...z.verlauf].reverse();
  const u = P.schmerzVerlauf(z.beschwerden);
  return `<h1 class="gross">Verlauf</h1>
    ${z.einstellungen.schulter ? `<h2>Schulter und Nacken</h2><p class="hinweis${u.art === 'gleich' || u.art === 'schlechter' ? ' warnung' : ''}">${schmerzText(u)}</p>
      ${z.beschwerden.length > 1 ? diagramm({ name: 'Beschwerden an Schulter und Nacken', von: 0, bis: 10, hoehe: 150, rand: 22,
        linien: [0, 5, 10].map(n => ({ wert: n, text: String(n) })),
        punkte: z.beschwerden.map(b => ({ ...b, text: `${b.wert} von 10` })) }) : ''}` : ''}
    ${kurvenListe()}
    <h2>Trainings</h2>
    ${v.length ? `<ul class="historie">${v.slice(0, 60).map(x => `<li><b>${tagText(x.datum)}</b><span>Training ${x.typ}, ${x.minuten} min</span><small>${x.uebungen.map(y => `${esc(UEBUNGEN[y.id].name)} ${y.geschafft.join('/')}`).join(', ')}</small></li>`).join('')}</ul>`
      : '<p>Hier stehen deine Trainings, sobald du das erste abgeschlossen hast.</p>'}`;
}

/* ---------- Einstellungen ---------- */

function auswahl(name, titel, werte, jetzt, hilfe = '') {
  return `<fieldset><legend>${titel}</legend><div class="wahl${werte.length > 6 ? ' tage' : ''}">${werte.map(([w, n]) => `<button data-setze="${name}" data-wert="${esc(JSON.stringify(w))}" aria-pressed="${Array.isArray(jetzt) ? jetzt.includes(w) : jetzt === w}">${n}</button>`).join('')}</div>${hilfe ? `<p>${hilfe}</p>` : ''}</fieldset>`;
}
function formular() {
  const e = z.einstellungen;
  return `
    ${auswahl('proWoche', 'Krafttrainings pro Woche', [1, 2, 3].map(n => [n, n]), e.proWoche)}
    ${auswahl('minuten', 'Dauer', [10, 15, 20, 30].map(n => [n, `${n} min`]), e.minuten)}
    ${auswahl('lauftage', 'An welchen Tagen läufst du?', TAGE.map((t, i) => [i, t]), e.lauftage)}
    ${auswahl('langerLauf', 'Wann ist der lange Lauf?', [...TAGE.map((t, i) => [i, t]), [null, 'keiner']], e.langerLauf)}
    ${auswahl('krafttage', 'An welchen Tagen machst du Krafttraining?', TAGE.map((t, i) => [i, t]), P.krafttage(e), `Vorschlag, passend zu deinen Läufen: ${liste(P.vorschlagTage({ ...e, proWoche: P.krafttage(e).length }).map(t => TAGE_LANG[t]))}. Höchstens drei Tage.`)}
    ${auswahl('beine', 'Beinübungen', [['aus', 'keine'], ['wenig', 'einmal pro Woche'], ['normal', 'jedes Mal']], e.beine, 'Am Tag vor, während und nach dem langen Lauf fallen sie immer weg.')}
    ${auswahl('schulter', 'Schwerpunkt Schulter und Nacken', [[true, 'ja'], [false, 'nein']], e.schulter, 'Mehr Übungen für oberen Rücken, Nacken und tiefe Schultermuskeln, nichts über Kopf. Bei Taubheit, Kribbeln, Kraftverlust, nach einem Unfall oder bei starken Schmerzen in Ruhe zuerst zum Arzt.')}
    <div><label class="uhrzeit"><span><b>Dein Halbmarathon</b></span><input type="date" data-rennen value="${e.rennen ?? ''}"></label>
      <div id="rennfelder"${e.rennen ? '' : ' hidden'}><label class="uhrzeit"><span>Zielzeit</span><select data-zielzeit><option value="">gut ankommen</option>${[...Array(19).keys()].map(i => 90 + 5 * i).map(m => `<option value="${m}"${m === e.zielzeit ? ' selected' : ''}>${L.alsZeit(m)} h</option>`).join('')}</select></label>
      <label class="uhrzeit"><span>Längster Lauf der letzten vier Wochen</span><span class="dauer"><input type="text" inputmode="decimal" autocomplete="off" data-laengster value="${e.laengster === null ? '' : L.alsKm(e.laengster)}" placeholder="10"> km</span></label></div>
      <p class="klein">Freiwillig. Daraus macht die App deinen Laufplan. Zwei Wochen vorher wird das Krafttraining kürzer und lässt die Beine aus, die letzten zwei Tage ist Pause. Danach baut es sich wieder auf.</p></div>
    ${terminFelder()}`;
}
function terminFelder() {
  const e = z.einstellungen;
  const uhr = (name, titel) => `<label class="uhrzeit"><span>${titel}</span><input type="time" data-zeit="${name}" value="${e[name]}" required></label>`;
  const kurzeLaeufe = e.lauftage.some(t => t !== e.langerLauf), mitPlan = !!laufplan();
  return `${auswahl('kalender', 'Termine mit Erinnerung im Kalender', [[true, 'ja'], [false, 'nein']], e.kalender, 'Die App bereitet immer eine Woche vor. Du bestätigst sie einmal im iPhone-Kalender.')}
    ${e.kalender ? `<div class="zeiten"><h2>Uhrzeiten</h2>${uhr('kraftZeit', 'Krafttraining')}${kurzeLaeufe ? uhr('laufZeit', 'Lauftraining') : ''}${e.langerLauf !== null ? uhr('langZeit', 'Langer Lauf') : ''}</div>
    ${mitPlan ? '<p class="klein">Wie lange die Läufe dauern, rechnet die App aus dem Laufplan aus.</p>' : ''}
    ${kurzeLaeufe && !mitPlan ? auswahl('laufMinuten', 'Wie lange dauert ein Lauftraining?', [30, 45, 60, 75].map(n => [n, `${n} min`]), e.laufMinuten) : ''}
    ${e.langerLauf !== null && !mitPlan ? auswahl('langMinuten', 'Wie lange dauert der lange Lauf?', [60, 90, 120, 150].map(n => [n, `${n} min`]), e.langMinuten) : ''}
    ${auswahl('erinnerung', 'Wann soll dich der Kalender erinnern?', [[15, '15 min vorher'], [30, '30 min vorher'], [60, '1 Stunde vorher'], [120, '2 Stunden vorher'], [null, 'gar nicht']], e.erinnerung)}` : ''}`;
}
function einstellungen() {
  const e = z.einstellungen;
  return `<h1 class="gross">Einstellungen</h1>${formular()}
    ${auswahl('stimme', 'Stimme', [[true, 'an'], [false, 'nur Töne']], e.stimme)}
    ${auswahl('musik', 'Musik', [['eigene', 'aus der App'], ['andere', 'meine eigene läuft'], ['aus', 'keine']], e.musik, 'Mit „meine eigene läuft“ soll zum Beispiel Spotify weiterspielen.')}
    ${e.musik === 'eigene' ? auswahl('lautstaerke', 'Lautstärke der Musik', [[0.25, 'leise'], [0.5, 'mittel'], [0.9, 'laut']], e.lautstaerke) : ''}
    ${e.kalender ? '<button data-tu="kalender">Woche in den Kalender</button>' : ''}
    <button data-tu="probe">Stimme und Musik anhören</button>
    ${auswahl('film', 'Animationen', ARTEN.map(([a, n]) => [a, n.toLowerCase()]), e.film, 'Beide zeigen dieselbe Bewegung. Du kannst auch direkt unter jeder Animation umschalten.')}
    <h2>Deine Daten</h2><p>Alles liegt nur auf diesem Gerät. ${z.gesichert ? `Zuletzt gesichert am ${tagText(z.gesichert)}.` : 'Du hast noch nichts gesichert.'} Die App erinnert dich alle vier Wochen.</p>
    <div class="reihe"><button data-tu="ausgeben">Sichern</button><label class="knopf">Einlesen<input type="file" accept="application/json,.json" data-tu="einlesen"></label></div>
    <button class="weh" data-tu="loeschen">Alles löschen</button>`;
}
function einrichten() {
  leiste.hidden = true;
  app.innerHTML = `<div class="seite"><h1 class="gross">Richte dein Training ein</h1><p>Du kannst später alles ändern.</p>${formular()}<button class="haupt" data-tu="eingerichtet">Speichern</button></div>`;
}

/* ---------- Bedienung ---------- */


document.addEventListener('click', ev => {
  const k = ev.target.closest('button'); if (!k) return;
  const d = k.dataset;
  if (d.filmart) { z.einstellungen.film = d.filmart; sichern(); return wechsleArt(d.filmart); }      // geht auch im Training
  if (document.body.classList.contains('im-training')) return;
  if (d.seite) return zeige(d.seite);
  if (d.uebung) return uebung(d.uebung);
  if (d.strecke) return strecke(d.strecke, Number(d.km) || 0);
  if ('laufneu' in d) return laufFormular(null, d.laufneu);
  if (d.lauf) return laufFormular(Number(d.lauf));
  if (d.gefuehl) { entwurf.gefuehl = d.gefuehl; return app.querySelectorAll('[data-gefuehl]').forEach(b => b.setAttribute('aria-pressed', b === k)); }
  if (d.schmerz) return waehleSchmerz(k);
  if (d.tausch) { z.einstellungen.tausch = P.tausche(z.einstellungen.tausch, d.tausch, d.zu || null); sichern(); const y = scrollY; uebung(d.id); return scrollTo(0, y); }
  if (d.ruhe) { z.staende[d.ruhe].ruheBis = null; sichern(); return uebung(d.ruhe); }
  if (d.stufe) {
    const stufe = Number(d.stufe);
    z.staende[d.id] = { stufe, ziel: UEBUNGEN[d.id].stufen[stufe].min, getestet: true, unter: 0, ruheBis: null };
    const y = scrollY; sichern(); uebung(d.id); return scrollTo(0, y);
  }
  if (d.setze) {
    const w = JSON.parse(d.wert), e = z.einstellungen;
    if (d.setze === 'krafttage') {
      const tage = P.krafttage(e), neu = tage.includes(w) ? tage.filter(x => x !== w) : [...tage, w].sort();
      if (neu.length < 1 || neu.length > 3) return;
      e.krafttage = neu; e.proWoche = neu.length;
    } else if (d.setze === 'proWoche') { e.proWoche = w; e.krafttage = null; }
    else if (d.setze === 'lauftage') e.lauftage = e.lauftage.includes(w) ? e.lauftage.filter(x => x !== w) : [...e.lauftage, w].sort();
    else e[d.setze] = w;
    if (d.setze === 'langerLauf' && w !== null && !e.lauftage.includes(w)) e.lauftage = [...e.lauftage, w].sort();
    if (d.setze === 'lauftage' && !e.lauftage.includes(e.langerLauf)) e.langerLauf = null;
    sichern();
    const y = scrollY, sel = `[data-setze="${d.setze}"][data-wert="${CSS.escape(d.wert)}"]`;
    if (z.eingerichtet) zeige(d.setze === 'startort' ? 'laufen' : 'einstellungen', false); else einrichten();
    scrollTo(0, y); document.querySelector(sel)?.focus({ preventScroll: true });
    return;
  }
  switch (d.tu) {
    case 'vorbereiten': return vorbereiten();
    case 'zurueck': return zeige('heute');
    case 'laufplan': zeige('einstellungen'); document.querySelector('[data-setze=lauftage]').scrollIntoView({ block: 'center' }); return;
    case 'strecken': return alleStrecken();
    case 'lauf-speichern': return speichereLauf();
    case 'lauf-loeschen': if (confirm('Diesen Lauf löschen?')) { z.laeufe.splice(entwurf.index, 1); sichern(); zeige('laufen'); } return;
    case 'kalender': return kalenderAnsicht();
    case 'kalender-ja': z.kalenderBis = d.bis; sichern(); return zeige('heute');
    case 'kalender-neu': z.kalenderBis = null; sichern(); return kalenderAnsicht();
    case 'kalender-nein': document.getElementById('hilfe').hidden = false; return;
    case 'kopieren': navigator.clipboard.writeText(d.link).then(() => { k.textContent = 'Kopiert'; }, () => prompt('Diesen Link kopieren:', d.link)); return;
    case 'los': return los();
    case 'fortsetzen': return los(z.laufend);
    case 'verwerfen': z.laufend = null; sichern(); return zeige('heute');
    case 'eingerichtet': z.eingerichtet = true; sichern(); navigator.storage?.persist?.(); zeige('heute'); return z.einstellungen.kalender ? kalenderAnsicht() : undefined;
    case 'ausgeben': {
      const wann = new Date().toISOString();
      return S.gibAus({ ...z, gesichert: wann }).then(ok => { if (ok) { z.gesichert = wann; z.spaeter = null; sichern(); zeige(seite, false); } });
    }
    case 'spaeter': z.spaeter = new Date(Date.now() + 7 * 86400000).toISOString(); sichern(); return zeige('heute', false);
    case 'nacken': return nackenpause();
    case 'loeschen': if (confirm('Alle Trainings und Einstellungen auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen.')) { z = S.pruefe(null); sichern(); einrichten(); } return;
    case 'probe':
      if (probe) { probe.ende(); probe = null; k.textContent = 'Stimme und Musik anhören'; return; }
      probe = new Ton(z.einstellungen); probe.entsperre(); probe.musikAn('arbeit');
      setTimeout(() => probe?.sprich('Rudern, zweimal fünf Kilo. Zehn Wiederholungen.'), 2500);
      k.textContent = 'Anhalten'; return;
  }
});
document.addEventListener('change', async ev => {
  const d = ev.target.dataset;
  if (d.zeit) {
    // Nur merken, nicht neu zeichnen: Sonst schließt sich das Uhrzeitrad auf dem iPhone.
    if (/^\d\d:\d\d$/.test(ev.target.value)) { z.einstellungen[d.zeit] = ev.target.value; sichern(); } else ev.target.value = z.einstellungen[d.zeit];
    return;
  }
  if ('rennen' in d) {
    const e = z.einstellungen, vorbei = P.tageBis(e.rennen, new Date()) < 0;
    e.rennen = /^\d{4}-\d\d-\d\d$/.test(ev.target.value) ? ev.target.value : null;
    startePlan(vorbei); document.getElementById('rennfelder').hidden = !e.rennen;
    return sichern();
  }
  if ('zielzeit' in d) { z.einstellungen.zielzeit = Number(ev.target.value) || null; return sichern(); }
  if ('laengster' in d) {
    const km = zahlAus(ev.target.value);
    z.einstellungen.laengster = km >= 1 && km <= 60 ? km : null;
    ev.target.value = z.einstellungen.laengster === null ? '' : L.alsKm(km);
    startePlan(true); return sichern();
  }
  if (d.tu === 'kurz') { kurz = ev.target.checked; zeige('heute', false); }
  if (d.tu === 'einlesen' && ev.target.files[0]) {
    try {
      const inhalt = await ev.target.files[0].text(), touren = W.pruefeStrecken(JSON.parse(inhalt));
      if (touren) {
        z.strecken = touren; sichern(); meldung = `${touren.strecken.length} Strecken sind eingelesen.`; return zeige('laufen');
      }
      const neu = S.liesEin(inhalt);
      if (confirm(`Sicherung mit ${neu.verlauf.length} Trainings und ${neu.laeufe.length} Läufen einlesen? Der jetzige Stand auf diesem Gerät wird ersetzt.`)) { neu.strecken ??= z.strecken; z = neu; z.eingerichtet = true; sichern(); zeige('verlauf'); }
    } catch { alert('Diese Datei passt nicht zu Turnstunde. Wähle eine Datei, die mit „turnstunde-“ beginnt.'); }
    ev.target.value = '';
  }
});

if (z.einstellungen.rennen && !z.einstellungen.laufStart) { startePlan(); sichern(); }
if (z.eingerichtet) zeige('heute'); else einrichten();
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  navigator.serviceWorker.register('sw.js');
  // Filme nach und nach aufs Gerät holen, die gewählte Darstellung zuerst. Danach läuft alles ohne Netz.
  navigator.serviceWorker.ready.then(r => setTimeout(() => r.active.postMessage({ filme: filmListe(UEBUNGEN) }), 3000));
}
