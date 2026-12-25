import { UEBUNGEN, NACKENPAUSE } from './uebungen.js';
import * as P from './plan.js';
import * as S from './speicher.js';
import * as K from './kalender.js';
import * as L from './laufen.js';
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
  seite = neu; pfad = []; jetzt = () => zeige(neu, false);
  leiste.hidden = false;
  leiste.innerHTML = BEREICHE.map(([id, n]) => `<button data-seite="${id}"${id === seite ? ' aria-current="page"' : ''}>${n}</button>`).join('');
  app.innerHTML = `<div class="seite">${({ heute, laufen, uebungen, verlauf, einstellungen })[seite]()}</div>`;
  meldung = '';
  if (oben) scrollTo(0, 0);
}
// Unterseiten beim Laufen: „Zurück“ führt einen Schritt zurück, an dieselbe Stelle der Liste.
let pfad = [], jetzt = null;
function oeffne(ansicht) { pfad.push([jetzt, scrollY]); jetzt = ansicht; ansicht(); scrollTo(0, 0); }
function einenZurueck() { const [ansicht, y] = pfad.pop(); jetzt = ansicht; ansicht(); scrollTo(0, y); }
const ohneHanteln = () => z.ohneHanteln === K.tagSchluessel(new Date());       // gilt nur für heute
const training = () => P.baueTraining({ einstellungen: z.einstellungen, staende: z.staende, verlauf: z.verlauf, minuten: kurz ? 10 : z.einstellungen.minuten, beineRuhen: L.beineRuhen(z.einstellungen, z.laeufe, z.vorgemerkt), ohneHanteln: ohneHanteln() });

/* ---------- Heute ---------- */

function wochenleiste() {
  const e = z.einstellungen, jetzt = new Date(), start = P.wochenstart(jetzt);
  const erledigt = P.inDieserWoche(z.verlauf, jetzt).map(v => P.wochentag(new Date(v.datum)));
  const plan = P.krafttage(e);
  return `<ol class="woche">${TAGE.map((t, i) => {
    const tag = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), geplant = plan.includes(i) && !P.laufphase(e, tag)?.pause;
    const text = erledigt.includes(i) ? 'Fertig' : K.tagSchluessel(tag) === e.rennen ? 'Rennen' : geplant ? 'Kraft' : '';
    return `<li class="${erledigt.includes(i) ? 'fertig' : geplant ? 'plan' : ''}${i === P.wochentag(jetzt) ? ' heute' : ''}"><b>${t}</b><span>${text}</span></li>`;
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
  if (!S.sicherungFaellig(z)) return kalenderHinweis();        // Sichern geht vor, es ist nur alle vier Wochen dran
  const wochen = z.gesichert ? Math.floor((Date.now() - new Date(z.gesichert)) / (7 * 86400000)) : 0;
  return `<div class="hinweis"><p>${wochen ? `Deine letzte Sicherung ist ${wochen} Wochen alt.` : 'Deine Trainings sind noch nirgends gesichert.'} Geht das iPhone verloren, sind sie sonst weg.</p><button data-tu="ausgeben">Sichern</button> <button data-tu="spaeter">Später</button></div>`;
}

function heute() {
  const t = training(), n = P.inDieserWoche(z.verlauf, new Date()).length, e = z.einstellungen, phase = P.laufphase(e), mahnung = erinnerung(), rennen = laufHinweis(phase), lauf = laufHeute();
  const nackenKnopf = '<button data-tu="nacken">Nackenpause, 3 Minuten</button>';
  const frei = !phase?.pause && !z.laufend && !P.krafttage(e).includes(P.wochentag(new Date()));
  const zeile = u => {
    const s = P.stufeVon(u.id, u), d = UEBUNGEN[u.id];
    return `<li><button data-uebung="${u.id}"><span><b>${esc(d.name)}</b><br>${esc(s.name)}</span><span>${!u.test ? `${u.saetze} × ${u.ziel}${d.zeit ? ' s' : ''}` : `${u.saetze} ${u.saetze === 1 ? 'Satz' : 'Sätze'}`}</span></button></li>`;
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
    ${phase?.pause ? '' : `<div>${e.minuten > 10 && !phase ? `<label class="schalter"><input type="checkbox" data-tu="kurz"${kurz ? ' checked' : ''}> Heute nur 10 Minuten</label>` : ''}
      <label class="schalter"><input type="checkbox" data-tu="ohne"${ohneHanteln() ? ' checked' : ''}> Heute ohne Hanteln</label>
      ${ohneHanteln() ? '<p class="klein">Du brauchst nur Boden, Wand und einen stabilen Stuhl oder Tisch. Die Stufen passen zu deinem Stand mit Hanteln, neue Übungen beginnen mit einem Testsatz.</p>' : ''}</div>`}
    ${phase?.pause ? '<button data-tu="vorbereiten">Trotzdem 10 Minuten trainieren</button>' : `<ul class="plan">${t.uebungen.map(zeile).join('')}</ul>`}
    ${phase?.pause || (frei && !mahnung && !rennen && !lauf) ? '' : nackenKnopf}
    <div class="unten">${phase?.pause ? '<button class="haupt" data-tu="nacken">Nackenpause, 3 Minuten</button>' : '<button class="haupt" data-tu="vorbereiten">Training starten</button>'}</div>`;
}

/* ---------- Laufen ---------- */

// Kein fester Plan: „Heute laufe ich“ fragt nach Vorschlägen, und erst die Auswahl wird gemerkt.
const GEFUEHL = [['leicht', 'leicht'], ['gut', 'genau richtig'], ['zuviel', 'zu viel']];
const kmText = km => `${L.alsKm(km)}\u00a0km`;
const zeitText = min => (min < 60 ? `${min} min` : `${L.alsZeit(min)} h`);
const mitDatum = s => new Date(`${s}T12:00`);
const streckeVon = id => z.strecken?.strecken.find(s => s.id === id) ?? null;
const laufName = l => streckeVon(l.strecke)?.name ?? L.TITEL[l.art] ?? 'Lauf';

function laufHeute() {
  const v = z.vorgemerkt;
  return v?.datum === K.tagSchluessel(new Date()) ? `<div class="hinweis"><p><b>Heute läufst du ${kmText(v.km)}</b><br>${esc(laufName(v))}</p><button data-seite="laufen">Zum Lauf</button></div>` : '';
}

function laufen() {
  const e = z.einstellungen, laeufe = z.laeufe.map((l, i) => ({ ...l, i })).reverse(), heute = K.tagSchluessel(new Date());
  return `<h1 class="gross">Laufen</h1>
    ${meldung ? `<p class="hinweis" role="status">${meldung}</p>` : ''}
    ${z.vorgemerkt ? vorgemerkt(z.vorgemerkt, heute) : ''}
    ${z.vorgemerkt?.datum === heute ? '' : '<button class="haupt" data-tu="heute-laufen">Heute laufe ich</button>'}
    ${rennStand()}
    <h2>Deine Läufe</h2>
    ${laeufe.length ? `<ul class="plan">${laeufe.slice(0, 5).map(laufZeile).join('')}</ul>${laeufe.length > 5 ? `<button data-tu="alle-laeufe">Alle ${laeufe.length} Läufe ansehen</button>` : ''}`
      : '<p>Trage deine Läufe nach dem Laufen ein, dann passen die Vorschläge immer besser. Kilometer und Zeit stehen in Apple Fitness.</p>'}
    <button data-tu="lauf-neu">Lauf eintragen</button>
    <div class="reihe"><label class="knopf">Läufe einlesen<input type="file" accept="application/json,.json" data-tu="einlesen"></label>${laeufe.length ? '<button data-tu="laeufe-ausgeben">Läufe ausgeben</button>' : ''}</div>
    <h2>Strecken</h2>
    ${z.strecken ? `<button data-tu="strecken">Alle ${z.strecken.strecken.length} Strecken ansehen</button>`
      : '<p>Mit einer Streckendatei schlägt dir die App auch passende Runden mit Karte vor.</p><label class="knopf">Streckendatei einlesen<input type="file" accept="application/json,.json" data-tu="einlesen"></label>'}
    ${e.schulter ? '<h2>Schultern beim Laufen</h2><p>Lass die Schultern tief und die Hände locker, und schüttle die Arme alle paar Kilometer aus.</p><p class="hinweis warnung">Kommt der Schmerz vor allem bei Anstrengung und geht in Ruhe wieder weg, lass dein Herz ärztlich prüfen. Kommen Druck auf der Brust oder Atemnot dazu, ruf die 112.</p>' : ''}`;
}
const laufZeile = l => `<li><button data-lauf="${l.i}"><span><b>${tagText(mitDatum(l.datum))}</b>${streckeVon(l.strecke) ? `<br>${esc(streckeVon(l.strecke).name)}` : ''}<br>${l.minuten ? `${zeitText(l.minuten)}, ${L.alsTempo(l.minuten * 60 / l.km)} pro km` : 'ohne Zeit'}${l.schulter !== null && z.einstellungen.schulter ? `<br>Schulter ${l.schulter} von 10` : ''}</span><span>${kmText(l.km)}</span></button></li>`;
function alleLaeufe() {
  leiste.hidden = true;
  const monate = new Map();
  z.laeufe.map((l, i) => ({ ...l, i })).reverse().forEach(l => { const m = l.datum.slice(0, 7); monate.set(m, [...(monate.get(m) ?? []), l]); });
  app.innerHTML = `<div class="seite"><button class="zurueck" data-tu="einen-zurueck">Zurück</button><h1 class="gross">Deine Läufe</h1>
    ${[...monate].map(([m, l]) => `<h2>${mitDatum(`${m}-15`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}: ${kmText(Math.round(l.reduce((a, x) => a + x.km, 0)))}</h2><ul class="plan">${l.map(laufZeile).join('')}</ul>`).join('')}</div>`;
}
// Der ausgesuchte Lauf. Bleibt stehen, bis klar ist, ob er gelaufen wurde.
function vorgemerkt(v, heute) {
  const s = streckeVon(v.strecke), jetzt = v.datum === heute, wie = L.beschreibung(v, z.einstellungen);
  return `<div class="hinweis"><h2>${jetzt ? 'Heute läufst du' : `Bist du am ${mitDatum(v.datum).toLocaleDateString('de-DE', L.tageSeit(v.datum) < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' })} gelaufen?`}</h2>
    ${s ? `<ul class="plan">${tour(s)}</ul>` : `<p><b>${esc(laufName(v))}, ${kmText(v.km)}</b></p>`}
    ${jetzt && wie ? `<p>${s && v.art ? `${L.TITEL[v.art]}. ` : ''}${wie}</p>` : ''}
    ${jetzt ? '<button class="haupt" data-tu="vorgemerkt-ja">Bin ich gelaufen</button><div class="reihe"><button data-tu="heute-laufen">Etwas anderes</button><button data-tu="vorgemerkt-nein">Doch nicht</button></div>'
      : '<div class="reihe"><button data-tu="vorgemerkt-ja">Ja, eintragen</button><button data-tu="vorgemerkt-nein">Nein</button></div>'}</div>`;
}
const zielUrteil = (p, ziel) => (ziel < p.von ? `Dein Ziel von ${L.alsZeit(ziel)} h ist also noch ehrgeizig.` : ziel > p.bis ? `Dein Ziel von ${L.alsZeit(ziel)} h passt gut.` : `Dein Ziel von ${L.alsZeit(ziel)} h liegt genau in diesem Bereich.`);
function rennStand() {
  const e = z.einstellungen, f = L.form(e, z.laeufe), d = P.tageBis(e.rennen, new Date()), p = L.prognose(z.laeufe), angaben = '<button data-tu="laufangaben">Angaben zum Laufen</button>';
  const weit = f.bekannt ? ` Dein längster Lauf der letzten 30 Tage: ${kmText(Math.round(f.basis * 10) / 10)}.` : '';
  if (d === null || d < 0) return f.bekannt ? '' : `<p>Trag deinen längsten Lauf der letzten vier Wochen ein, dann passen die Vorschläge von Anfang an.</p>${angaben}`;
  const ziel = f.bekannt && d > 28 && f.basis < L.GIPFEL - 1 ? ` Schön wäre es, wenn du bis drei Wochen vorher einmal etwa ${L.GIPFEL}\u00a0km schaffst. Die Vorschläge führen dich langsam dorthin.` : '';
  return `<p>${d ? `Noch ${d} ${d === 1 ? 'Tag' : 'Tage'} bis zum Halbmarathon.` : 'Heute ist dein Halbmarathon. Viel Erfolg!'}${weit}${ziel}</p>
    ${p && d > 0 ? `<p>Nach deinen schnellsten Läufen der letzten 60 Tage sind im Rennen etwa <b>${p.von === p.bis ? '' : `${L.alsZeit(p.von)} bis `}${L.alsZeit(p.bis)} h</b> drin.${e.zielzeit ? ` ${zielUrteil(p, e.zielzeit)}` : ''}</p><p class="klein">Das ist eine Schätzung. Wetter, Höhenmeter und lange Läufe spielen auch mit.</p>` : ''}${f.bekannt ? '' : angaben}`;
}

// Eine Strecke in einer Liste, mit kleinem Kartenbild.
const tour = s => `<li><button class="tour" data-strecke="${s.id}">${W.vorschau(z.strecken, s)}<span><b class="km">${kmText(s.km)}</b><b>${esc(s.name)}</b>${s.ufer >= 0.1 ? `<small>${kmText(Math.round(s.km * s.ufer))} am Wasser</small>` : ''}${s.zusatz ? `<small>${esc(s.zusatz)}</small>` : ''}</span></button></li>`;
const startwahl = () => {
  const orte = W.starts(z.strecken);
  return orte.length > 1 ? auswahl('startort', 'Wo startest du?', [[null, 'egal'], ...orte.map(o => [o, esc(o) + (W.zusatzAb(z.strecken, o) ? ` (${esc(W.zusatzAb(z.strecken, o))})` : '')])], z.einstellungen.startort) : '';
};

let vorschlag = 0;
function heuteLaufen() {
  leiste.hidden = true;
  const e = z.einstellungen, v = L.empfehlung(e, z.laeufe), l = v.laeufe[vorschlag] ?? v.laeufe[0];
  app.innerHTML = `<div class="seite"><button class="zurueck" data-tu="einen-zurueck">Zurück</button>
    <h1 class="gross">Heute laufe ich</h1><p>${v.satz}</p>
    ${l ? `<ul class="laufwahl">${v.laeufe.map((x, i) => `<li><button data-vorschlag="${i}" aria-pressed="${x === l}"><span><b>${L.TITEL[x.art]}</b><small>etwa ${zeitText(L.dauer(x.km, e, z.laeufe))}${i || v.laeufe.length < 2 ? '' : ', passt heute am besten'}</small></span><b class="km">${kmText(x.km)}</b></button></li>`).join('')}</ul>
      <p>${L.beschreibung(l, e)}</p>${streckenDazu(l)}` : ''}
    ${z.strecken ? `<button data-tu="strecken">${l ? 'Lieber selbst aussuchen' : 'Trotzdem Strecken ansehen'}</button>` : ''}</div>`;
}
function streckenDazu(l) {
  const ohne = `<button data-tu="ohne-strecke"${z.strecken ? '' : ' class="haupt"'}>${z.strecken ? 'Ohne Strecke vormerken' : 'Den laufe ich heute'}</button>`;
  if (!z.strecken) return ohne;
  const p = W.passende(z.strecken, l.km, { start: z.einstellungen.startort, bis: Math.max(l.km, L.form(z.einstellungen, z.laeufe).hoechstens), zuletzt: z.laeufe.slice(-3).map(x => x.strecke) });
  return `<h2>Strecken für etwa ${kmText(l.km)}</h2>${startwahl()}
    ${p.genau ? '' : `<p>${p.strecken.length ? 'Genau so lang ist hier keine Strecke. Am nächsten kommen:' : 'Von hier aus gibt es keine Strecke, die kurz genug ist.'}</p>`}
    <ul class="plan">${p.strecken.slice(0, 6).map(tour).join('')}</ul>${ohne}`;
}
// Aufgeklappte Startorte. Bleiben gemerkt, damit „Zurück“ von einer Strecke an dieselbe Stelle führt.
let offen = new Set();
function alleStrecken() {
  leiste.hidden = true;
  app.innerHTML = `<div class="seite"><button class="zurueck" data-tu="einen-zurueck">Zurück</button><h1 class="gross">Strecken</h1>
    ${W.gruppen(z.strecken).map(g => `<details class="gruppe" data-start="${esc(g.start)}"${offen.has(g.start) ? ' open' : ''}><summary><span><b>Start: ${esc(g.start)}</b><small>${g.strecken.length === 1 ? `1 Strecke, ${kmText(g.strecken[0].km)}` : `${g.strecken.length} Strecken, ${L.alsKm(g.strecken[0].km)} bis ${kmText(g.strecken.at(-1).km)}`}${g.zusatz ? `<br>${esc(g.zusatz)}` : ''}</small></span></summary>
      ${g.laengen.map(l => `<h2>${l.titel}</h2><ul class="plan">${l.strecken.map(tour).join('')}</ul>`).join('')}</details>`).join('')}</div>`;
}
function strecke(id) {
  const s = streckeVon(id), teile = W.rennteile(s), f = L.form(z.einstellungen, z.laeufe), war = z.laeufe.filter(l => l.strecke === id).at(-1);
  const dran = z.vorgemerkt?.strecke === id && z.vorgemerkt.datum === K.tagSchluessel(new Date());
  leiste.hidden = true;
  app.innerHTML = `<div class="seite"><button class="zurueck" data-tu="einen-zurueck">Zurück</button>
    <h1 class="gross">${esc(s.name)}</h1><p>${kmText(s.km)}, etwa ${zeitText(L.dauer(s.km, z.einstellungen, z.laeufe))}. Start: ${esc(s.stationen[0]?.name ?? s.start)}</p>${s.zusatz ? `<p><b>${esc(s.zusatz[0].toUpperCase() + s.zusatz.slice(1))}</b></p>` : ''}
    ${W.karte(z.strecken, s)}
    ${f.bekannt && s.km > f.hoechstens + 0.05 ? `<p class="hinweis warnung">Diese Strecke ist deutlich länger als dein längster Lauf der letzten 30 Tage (${kmText(Math.round(f.basis * 10) / 10)}). Besser sind gerade höchstens ${kmText(Math.floor(f.hoechstens * 10) / 10)}.</p>` : ''}
    ${dran ? '<p class="hinweis"><b>Die läufst du heute.</b></p>' : `<button class="haupt" data-tu="nehme" data-id="${id}">Die laufe ich heute</button>`}
    <button${dran ? ' class="haupt"' : ''} data-tu="gelaufen" data-id="${id}">Die bin ich gelaufen</button>
    ${war ? `<p>Zuletzt gelaufen: ${tagText(mitDatum(war.datum))}, ${kmText(war.km)}${war.minuten ? ` in ${zeitText(war.minuten)}` : ''}.</p>` : ''}
    <ol class="stationen">${s.stationen.map(o => `<li><span>${esc(o.name)}</span><b>${o.km ? kmText(o.km) : 'Start'}</b></li>`).join('')}</ol>
    ${s.ufer >= 0.1 ? `<p>Davon führen ${kmText(Math.round(s.km * s.ufer * 10) / 10)} direkt am Wasser entlang.</p>` : ''}
    ${teile ? `<p>Vom Halbmarathon lernst du dabei Kilometer ${teile} kennen.</p>` : ''}
    ${z.strecken.hinweis ? `<p class="klein">${esc(z.strecken.hinweis)}</p>` : ''}</div>`;
}

// Welche Art Lauf das ist: der angetippte Vorschlag, sonst ein anderer, wenn die Länge dazu passt.
function artFuer(km) {
  const alle = L.empfehlung(z.einstellungen, z.laeufe).laeufe, l = [alle[vorschlag], ...alle].find(x => x && Math.abs(x.km - km) <= Math.max(1, x.km * 0.15));
  return { art: l?.art ?? null, tempoKm: l?.tempoKm ?? null };
}
function merkeVor(km, id = null) {
  z.vorgemerkt = { datum: K.tagSchluessel(new Date()), km, strecke: id, ...artFuer(km) };
  sichern(); meldung = ''; zeige('laufen');
}

const skala = (name, jetzt) => `<div>${[...Array(11).keys()].map(i => `<button data-${name}="${i}" aria-pressed="${i === jetzt}">${i}</button>`).join('')}</div>`;

let entwurf = null;
// vorlage: { datum, km, strecke, art } für einen neuen Lauf, index für einen schon eingetragenen.
function laufFormular(index, vorlage = {}) {
  leiste.hidden = true;
  const alt = index === null ? null : z.laeufe[index], heute = K.tagSchluessel(new Date()), l = alt ?? vorlage;
  entwurf = { index, gefuehl: alt ? alt.gefuehl : 'gut', schulter: alt?.schulter ?? null, art: l.art ?? null, kmVorher: l.strecke ? streckeVon(l.strecke)?.km : null };
  const gruppe = o => `<optgroup label="${esc(o)}">${z.strecken.strecken.filter(s => s.start === o).sort((a, b) => a.km - b.km).map(s => `<option value="${s.id}"${s.id === l.strecke ? ' selected' : ''}>${esc(`${s.name}, ${L.alsKm(s.km)} km`)}</option>`).join('')}</optgroup>`;
  app.innerHTML = `<div class="seite"><button class="zurueck" data-tu="einen-zurueck">Zurück</button>
    <h1 class="gross">${alt ? 'Lauf ändern' : 'Lauf eintragen'}</h1>
    <div>${z.strecken ? `<label class="feld"><span>Strecke</span><select id="laufStrecke"><option value="">keine oder eine andere</option>${W.starts(z.strecken).map(gruppe).join('')}</select></label>` : ''}
    <label class="uhrzeit"><span>Tag</span><input type="date" id="laufTag" value="${l.datum ?? heute}" max="${heute}" required></label>
    <label class="uhrzeit"><span>Kilometer</span><input id="laufKm" type="text" inputmode="decimal" autocomplete="off" value="${l.km ? L.alsKm(l.km) : ''}"></label>
    <div class="uhrzeit"><span>Trainingszeit<small>freiwillig</small></span><span class="dauer"><label><input id="laufStd" type="text" inputmode="numeric" autocomplete="off" value="${alt?.minuten ? Math.floor(alt.minuten / 60) : ''}" placeholder="0"> h</label><label><input id="laufMin" type="text" inputmode="numeric" autocomplete="off" value="${alt?.minuten ? alt.minuten % 60 : ''}"> min</label></span></div></div>
    <fieldset><legend>Wie war der Lauf?</legend><div class="wahl">${GEFUEHL.map(([w, n]) => `<button data-gefuehl="${w}" aria-pressed="${w === entwurf.gefuehl}">${n}</button>`).join('')}</div><p>Bei „zu viel“ schlägt dir die App beim nächsten Mal etwas Leichteres vor.</p></fieldset>
    ${z.einstellungen.schulter ? `<fieldset class="schmerz"><legend>Wie stark war die Schulter beim Laufen zu spüren?</legend>${skala('laufschulter', entwurf.schulter)}<p>Freiwillig. 0 heißt gar nicht, 10 heißt unerträglich.</p></fieldset>` : ''}
    <p class="hinweis warnung" id="laufFehler" role="alert" hidden></p>
    <button class="haupt" data-tu="lauf-speichern">Speichern</button>
    ${alt ? '<button class="weh" data-tu="lauf-loeschen">Lauf löschen</button>' : ''}</div>`;
}
const zahlAus = s => (/^\d+([.,]\d+)?$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : s.trim() === '' ? 0 : NaN);
function speichereLauf() {
  const wert = id => document.getElementById(id)?.value ?? '', datum = wert('laufTag'), km = zahlAus(wert('laufKm')), ohneZeit = !(wert('laufStd') + wert('laufMin')).trim();
  const minuten = ohneZeit ? null : Math.round(zahlAus(wert('laufStd')) * 60 + zahlAus(wert('laufMin')));
  const fehler = !/^\d{4}-\d\d-\d\d$/.test(datum) || datum > K.tagSchluessel(new Date()) ? 'Wähle einen Tag, der nicht in der Zukunft liegt.'
    : !(km >= 0.1 && km <= 100) ? 'Trage die Kilometer ein, zum Beispiel 7,5.'
    : ohneZeit ? ''
    : !(minuten >= 1 && minuten <= 1200) ? 'Trage die Trainingszeit so ein: 0 h und 52 min. Oder lass beide Felder leer.'
    : minuten / km < 2.5 || minuten / km > 20 ? 'Kilometer und Zeit passen nicht zusammen. Schau noch einmal nach.' : '';
  if (fehler) { const f = document.getElementById('laufFehler'); f.textContent = fehler; f.hidden = false; return; }
  // Eine Kennung, die es in der jetzigen Streckendatei nicht gibt, bleibt beim Ändern stehen.
  const alt = entwurf.index === null ? null : z.laeufe[entwurf.index], strecke = wert('laufStrecke') || (alt?.strecke && !streckeVon(alt.strecke) ? alt.strecke : null);
  const neu = { datum, km: Math.round(km * 100) / 100, minuten, gefuehl: entwurf.gefuehl, art: entwurf.art, strecke, schulter: entwurf.schulter };
  if (alt) z.laeufe.splice(entwurf.index, 1);
  const vorher = L.form(z.einstellungen, z.laeufe);
  z.laeufe = [...z.laeufe, neu].sort((a, b) => a.datum.localeCompare(b.datum));
  if (z.vorgemerkt && z.vorgemerkt.datum <= datum) z.vorgemerkt = null;
  sichern();
  const t = L.tempo(z.einstellungen), schnitt = minuten * 60 / neu.km;
  meldung = `${kmText(neu.km)} ${minuten ? `in ${zeitText(minuten)}, das sind ${L.alsTempo(schnitt)} pro km` : 'sind eingetragen'}.${neu.gefuehl === 'zuviel' ? ' Beim nächsten Mal schlägt dir die App etwas Leichteres vor.'
    : t && minuten && ['lang', 'locker', 'kurz'].includes(neu.art) && schnitt < t.locker[0] - 15 ? ' Das war recht schnell. Ruhige Läufe dürfen langsam sein, dann bleibt mehr Kraft für die langen.'
    : !alt && vorher.bekannt && L.tageSeit(datum) <= 30 && neu.km > vorher.basis ? ' Das war dein längster Lauf seit mindestens 30 Tagen.' : ''}`;
  zeige('laufen');
}

// Alte Läufe aus einer Datei dazunehmen. Vorhandene bleiben, gefragt wird nur, wenn ein anderes Renndatum ersetzt würde.
function nimmLaeufe(datei) {
  const e = z.einstellungen, datum = s => mitDatum(s).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  const { laeufe, neu } = S.fuegeLaeufeHinzu(z.laeufe, datei.laeufe), da = datei.laeufe.length - neu, saetze = [];
  z.laeufe = laeufe;
  if (neu) saetze.push(`${neu === 1 ? '1 Lauf ist' : `${neu} Läufe sind`} neu dazugekommen.`);
  if (da) saetze.push(neu ? `${da} ${da === 1 ? 'war' : 'waren'} schon da.` : 'Diese Läufe waren alle schon da.');
  if (datei.rennen && (!e.rennen || e.rennen === datei.rennen || confirm(`In der App steht dein Halbmarathon am ${datum(e.rennen)}. Durch den ${datum(datei.rennen)} aus der Datei ersetzen?`))) {
    e.rennen = datei.rennen; e.zielzeit = datei.zielzeit ?? e.zielzeit;
    saetze.push(`Dein Halbmarathon ist am ${datum(e.rennen)}${e.zielzeit ? `, Zielzeit ${L.alsZeit(e.zielzeit)} h` : ''}.`);
  }
  // Alte Läufe sollen nicht sofort die Erinnerung ans Sichern auslösen.
  if (!z.gesichert && !z.spaeter) z.spaeter = new Date(Date.now() + 14 * 86400000).toISOString();
  sichern(); meldung = saetze.join(' '); zeige('laufen');
}

/* ---------- Kalender ---------- */

const langerTag = s => new Date(`${s}T12:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const naechsteWoche = () => K.woche(z.einstellungen, P.krafttage(z.einstellungen), new Date(), z.kalenderBis,
  tag => { const p = P.laufphase(z.einstellungen, tag); return p?.pause ? 0 : Math.min(z.einstellungen.minuten, p?.hoechstens ?? 99); });

// Erinnert erst wieder, wenn der letzte eingetragene Tag da ist.
function kalenderHinweis() {
  if (!z.einstellungen.kalender || (z.kalenderBis && z.kalenderBis > K.tagSchluessel(new Date()))) return '';
  return `<div class="hinweis"><p>${z.kalenderBis === K.tagSchluessel(new Date()) ? 'Heute endet die Woche in deinem Kalender.' : 'Für die nächsten sieben Tage steht noch nichts in deinem Kalender.'}</p><button data-tu="kalender">Woche in den Kalender</button></div>`;
}
function kalenderAnsicht() {
  leiste.hidden = true;
  const { ab, bis, termine } = naechsteWoche(), e = z.einstellungen;
  const adresse = `${new URL('kalender.html', location.href)}#${K.packe(termine, e.erinnerung)}`;
  // In der App vom Home-Bildschirm nimmt der iPhone-Kalender keine Dateien an, in Safari schon.
  const ziel = navigator.standalone ? `x-safari-${adresse}` : adresse;
  app.innerHTML = `<div class="seite"><button class="zurueck" data-seite="${seite}">Zurück</button>
    <h1 class="gross">Deine Woche</h1>
    <p>${langerTag(ab)} bis ${langerTag(bis)}. ${e.erinnerung === null ? 'Ohne Erinnerung.' : `Erinnerung ${e.erinnerung < 60 ? `${e.erinnerung} Minuten` : e.erinnerung === 60 ? 'eine Stunde' : 'zwei Stunden'} vorher.`}</p>
    ${termine.length ? `${K.liste(termine)}
    <a class="knopf haupt" id="nachSafari" href="${esc(ziel)}"${navigator.standalone ? '' : ' target="_blank" rel="noopener"'}>Weiter in Safari</a>
    <p>Tippe dort auf „In den Kalender“ und dann auf „Alle hinzufügen“. Komm danach hierher zurück.</p>` : '<p class="hinweis">In diesen Tagen ist rund um den Halbmarathon Trainingspause. Es gibt nichts einzutragen.</p>'}
    <div class="hinweis" id="geklappt" hidden><p><b>Stehen die Termine jetzt im Kalender?</b></p>
      <button data-tu="kalender-ja" data-bis="${bis}">Ja</button> <button data-tu="kalender-nein">Nein</button>
      <div id="hilfe" hidden><p>Kopiere den Link und füge ihn in Safari oben in die Adresszeile ein. Geh dort weiter wie beschrieben.</p><button data-tu="kopieren" data-link="${esc(adresse)}">Link kopieren</button></div></div>
    <button data-seite="einstellungen">Tage und Uhrzeiten ändern</button>
    ${z.kalenderBis && z.kalenderBis >= K.tagSchluessel(new Date()) ? `<button data-tu="kalender-neu">Eingetragene Woche neu anlegen</button><p>Bis ${langerTag(z.kalenderBis)} stehen schon Termine im Kalender. Hast du Tage oder Zeiten geändert, lösche dort zuerst die alten.</p>` : ''}</div>`;
  scrollTo(0, 0);
  document.getElementById('nachSafari')?.addEventListener('click', () => { document.getElementById('geklappt').hidden = false; });
}

const RUCKSACK = 'Für den Rucksack: Ein Liter Wasser wiegt 1 kg, deine beiden 5-kg-Hanteln zusammen 10 kg, wenn du sie heute nicht extra brauchst. Verteile alles so, dass nichts verrutscht.';
function vorbereiten() {
  leiste.hidden = true;
  const t = training(), spuerbar = S.beschwerdeHeute(z);
  const geraete = P.bereitlegen(t).map(g => (g === 'Wand' ? 'eine freie Wand' : ohneHanteln() && g === 'Matte' ? 'Matte oder großes Handtuch' : g));
  app.innerHTML = `<div class="seite">
    <h1 class="gross">Kurz vorbereiten</h1>
    <ul class="vorbereitung">
      <li><b>Bereitlegen</b><br>${geraete.map(g => esc(g[0].toUpperCase() + g.slice(1))).join('<br>')}${geraete.some(g => g.includes('Rucksack')) ? `<br><small>${RUCKSACK}</small>` : ''}</li>
      <li><b>iPhone hinstellen</b><br>Hochkant anlehnen, etwa zwei Meter entfernt. Der Bildschirm bleibt an.</li>
      <li><b>Apple Watch</b><br>In der App „Training“ das Krafttraining starten. Dann stehen Puls und Kalorien in Apple Fitness.</li>
    </ul>
    ${z.einstellungen.schulter ? `<fieldset class="schmerz"><legend>Wie stark sind Schulter oder Nacken heute zu spüren?</legend>
      ${skala('schmerz', spuerbar)}
      <p>0 heißt gar nicht, 10 heißt unerträglich. Der Wert wird gleich gemerkt, auch wenn du heute nicht trainierst.</p></fieldset><p class="hinweis" id="rat" aria-live="polite" hidden></p>` : ''}
    <button class="haupt" data-tu="los">Los geht’s</button>
    <button data-tu="zurueck">Zurück</button></div>`;
  zeigeRat(spuerbar);
  scrollTo(0, 0);
}
function waehleSchmerz(k) {
  S.merkeBeschwerde(z, Number(k.dataset.schmerz)); sichern();
  app.querySelectorAll('[data-schmerz]').forEach(b => b.setAttribute('aria-pressed', b === k));
  zeigeRat(Number(k.dataset.schmerz));
}
function zeigeRat(schmerz) {
  const rat = document.getElementById('rat');
  if (!rat) return;
  rat.hidden = schmerz === null || schmerz < 4;
  rat.textContent = schmerz >= 7 ? 'Das ist zu stark für Krafttraining. Lass das Training heute aus und geh spazieren. Bleibt es so, lass es ärztlich anschauen.'
    : schmerz >= 4 ? 'Trainiere heute vorsichtig: kleinere Bewegungen, und tippe nach dem Satz auf „Das tat weh“, wenn es schlimmer wird.' : '';
}

function los(fortsetzen = null) {
  const t = fortsetzen ? fortsetzen.training : training();
  const lauf = fortsetzen ? fortsetzen.lauf : null;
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
  const { staende, aenderungen, uebungen } = P.verbuche({ schritte: t.schritte, ergebnisse: lauf.ergebnisse, staende: z.staende, halten: !!P.laufphase(z.einstellungen) });
  z.staende = staende;
  const minuten = Math.max(1, Math.round(lauf.sekunden / 60));
  z.verlauf.push({ datum: new Date().toISOString(), typ: t.typ, minuten, ohne: !!t.ohne, uebungen });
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
    return `<li><button data-uebung="${id}"><span><b>${esc(u.name)}</b><br>${P.getauscht(id, z.einstellungen) === id ? esc(P.stufeVon(id, st).name) : `ersetzt durch ${esc(UEBUNGEN[P.getauscht(id, z.einstellungen)].name)}`}${u.ohne ? '<br><small>für Tage ohne Hanteln</small>' : ''}</span><span>Stufe ${st.stufe + 1} von ${u.stufen.length}</span></button></li>`;
  }).join('')}</ul>`).join('')}`;
}
function uebung(id) {
  const u = UEBUNGEN[id], st = P.standVon(z.staende, id), ruht = st.ruheBis && new Date(st.ruheBis) > new Date();
  app.innerHTML = `<div class="seite"><button class="zurueck" data-seite="${seite}">Zurück</button>
    <h1 class="gross">${esc(u.name)}</h1><p>${esc(u.muskeln)}${u.ohne ? '. Diese Übung kommt an Tagen ohne Hanteln dran.' : ''}</p>
    ${film(id, st.stufe)}
    <ol class="schritte">${u.schritte.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p><b>Achte darauf:</b> ${esc(u.achte)}</p>
    ${ruht ? `<p class="hinweis warnung">Pausiert bis ${tagText(st.ruheBis)}, weil sie wehtat. <button data-ruhe="${id}">Pause aufheben</button></p>` : ''}
    ${fortschritt(id)}
    <h2>Stufen</h2>
    <ol class="stufen">${u.stufen.map((s, i) => `<li class="${i === st.stufe ? 'jetzt' : i < st.stufe ? 'voll' : ''}"><button data-stufe="${i}" data-id="${id}" aria-pressed="${i === st.stufe}"><b>${esc(s.name)}</b><span>${esc(s.geraet)}, ${s.min} bis ${s.max} ${u.zeit ? 'Sekunden' : 'Wdh.'}</span></button></li>`).join('')}</ol>
    <p>Tippe auf eine Stufe, um sie selbst einzustellen.</p>
    ${u.stufen.some(s => s.geraet.includes('Rucksack')) ? `<p class="klein">${RUCKSACK}</p>` : ''}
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
  frei: 'Du spürst Schulter und Nacken gerade kaum. Weiter so.',
  gleich: 'Nach sechs Wochen hat sich an deinen Beschwerden wenig geändert. Lass Schulter und Nacken ärztlich oder physiotherapeutisch anschauen.',
  schlechter: 'Deine Beschwerden haben zugenommen. Lass Schulter und Nacken ärztlich anschauen, bevor du steigerst.',
}[u.art]);

function schmerzKurve(titel, werte) {
  const u = P.schmerzVerlauf(werte), beimLaufen = titel === 'Beim Laufen';
  return `${titel ? `<h3>${titel}</h3>` : ''}<p class="hinweis${u.art === 'gleich' || u.art === 'schlechter' ? ' warnung' : ''}">${beimLaufen ? LAUF_SCHMERZ[u.art] : schmerzText(u)}</p>
    ${werte.length > 1 ? diagramm({ name: `Beschwerden an Schulter und Nacken${titel ? `, ${titel}` : ''}`, von: 0, bis: 10, hoehe: 150, rand: 22,
      linien: [0, 5, 10].map(n => ({ wert: n, text: String(n) })),
      punkte: werte.map(b => ({ ...b, text: `${b.wert} von 10` })) }) : ''}`;
}
const LAUF_SCHMERZ = {
  sammeln: 'Nach etwa vier Wochen mit Angaben siehst du hier, ob die Schulter beim Laufen besser wird.',
  besser: 'Beim Laufen spürst du die Schulter weniger als am Anfang. Weiter so.',
  frei: 'Beim Laufen spürst du die Schulter gerade kaum. Weiter so.',
  gleich: 'Beim Laufen hat sich nach sechs Wochen wenig geändert. Lass die Schulter ärztlich oder physiotherapeutisch anschauen.',
  schlechter: 'Beim Laufen spürst du die Schulter stärker als am Anfang. Lass sie ärztlich anschauen.',
};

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
  const laufen = z.laeufe.filter(l => l.schulter !== null).map(l => ({ datum: l.datum, wert: l.schulter }));
  return `<h1 class="gross">Verlauf</h1>
    ${z.einstellungen.schulter ? `<h2>Schulter und Nacken</h2>${schmerzKurve(laufen.length ? 'Vor dem Krafttraining' : '', z.beschwerden)}${laufen.length ? schmerzKurve('Beim Laufen', laufen) : ''}` : ''}
    ${kurvenListe()}
    <h2>Trainings</h2>
    ${v.length ? `<ul class="historie">${v.slice(0, 60).map(x => `<li><b>${tagText(x.datum)}</b><span>Training ${x.typ}, ${x.minuten} min${x.ohne ? '<br>ohne Hanteln' : ''}</span><small>${x.uebungen.map(y => `${esc(UEBUNGEN[y.id].name)} ${y.geschafft.join('/')}`).join(', ')}</small></li>`).join('')}</ul>`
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
    ${auswahl('krafttage', 'An welchen Tagen machst du Krafttraining?', TAGE.map((t, i) => [i, t]), P.krafttage(e), `Vorschlag: ${liste(P.vorschlagTage({ proWoche: P.krafttage(e).length }).map(t => TAGE_LANG[t]))}. Höchstens drei Tage.`)}
    ${auswahl('beine', 'Beinübungen', [['aus', 'keine'], ['wenig', 'einmal pro Woche'], ['normal', 'jedes Mal']], e.beine, 'An Tagen mit einem Lauf und am Tag nach einem langen Lauf fallen sie weg.')}
    ${auswahl('schulter', 'Schwerpunkt Schulter und Nacken', [[true, 'ja'], [false, 'nein']], e.schulter, 'Mehr Übungen für oberen Rücken, Nacken und tiefe Schultermuskeln, nichts über Kopf. Bei Taubheit, Kribbeln, Kraftverlust, nach einem Unfall oder bei starken Schmerzen in Ruhe zuerst zum Arzt.')}
    ${terminFelder()}
    <h2 id="laufangaben">Laufen</h2>
    <div><label class="uhrzeit"><span>Längster Lauf der letzten vier Wochen</span><span class="dauer"><input type="text" inputmode="decimal" autocomplete="off" data-laengster value="${e.laengster === null ? '' : L.alsKm(e.laengster)}" placeholder="10"> km</span></label>
      <label class="uhrzeit"><span>Dein Halbmarathon</span><input type="date" data-rennen value="${e.rennen ?? ''}"></label>
      <label class="uhrzeit" id="rennfelder"${e.rennen ? '' : ' hidden'}><span>Zielzeit</span><select data-zielzeit><option value="">gut ankommen</option>${[...Array(19).keys()].map(i => 90 + 5 * i).map(m => `<option value="${m}"${m === e.zielzeit ? ' selected' : ''}>${L.alsZeit(m)} h</option>`).join('')}</select></label>
      <p class="klein">Alles freiwillig. Danach richten sich die Vorschläge unter „Laufen“. Zwei Wochen vor dem Halbmarathon wird das Krafttraining kürzer und lässt die Beine aus, die letzten zwei Tage ist Pause. Danach baut es sich wieder auf.</p></div>`;
}
function terminFelder() {
  const e = z.einstellungen;
  return `${auswahl('kalender', 'Krafttraining mit Erinnerung im Kalender', [[true, 'ja'], [false, 'nein']], e.kalender, 'Die App bereitet immer eine Woche vor. Du bestätigst sie einmal im iPhone-Kalender.')}
    ${e.kalender ? `<label class="uhrzeit"><span><b>Uhrzeit fürs Krafttraining</b></span><input type="time" data-zeit="kraftZeit" value="${e.kraftZeit}" required></label>
    ${auswahl('erinnerung', 'Wann soll dich der Kalender erinnern?', [[15, '15 min vorher'], [30, '30 min vorher'], [60, '1 Stunde vorher'], [120, '2 Stunden vorher'], [null, 'gar nicht']], e.erinnerung)}
    ${z.eingerichtet ? '<button data-tu="kalender">Woche in den Kalender</button>' : ''}` : ''}`;
}
function einstellungen() {
  const e = z.einstellungen;
  return `<h1 class="gross">Einstellungen</h1>${formular()}
    <h2>Ton und Bild</h2>
    ${auswahl('stimme', 'Stimme', [[true, 'an'], [false, 'nur Töne']], e.stimme)}
    ${auswahl('musik', 'Musik', [['eigene', 'aus der App'], ['andere', 'meine eigene läuft'], ['aus', 'keine']], e.musik, 'Mit „meine eigene läuft“ soll zum Beispiel Spotify weiterspielen.')}
    ${e.musik === 'eigene' ? auswahl('lautstaerke', 'Lautstärke der Musik', [[0.25, 'leise'], [0.5, 'mittel'], [0.9, 'laut']], e.lautstaerke) : ''}
    <button data-tu="probe">Stimme und Musik anhören</button>
    ${auswahl('film', 'Animationen', ARTEN.map(([a, n]) => [a, n.toLowerCase()]), e.film, 'Beide zeigen dieselbe Bewegung. Du kannst auch direkt unter jeder Animation umschalten.')}
    <h2>Deine Daten</h2><p>Alles liegt nur auf diesem Gerät. ${z.gesichert ? `Zuletzt gesichert am ${tagText(z.gesichert)}.` : 'Du hast noch nichts gesichert.'} Die App erinnert dich alle vier Wochen.</p>
    <div class="reihe"><button data-tu="ausgeben">Sichern</button><label class="knopf">Einlesen<input type="file" accept="application/json,.json" data-tu="einlesen"></label></div>
    <button class="weh" data-tu="loeschen">Alles löschen</button>`;
}
function einrichten() {
  leiste.hidden = true; pfad = []; jetzt = einrichten;
  app.innerHTML = `<div class="seite"><h1 class="gross">Richte dein Training ein</h1><p>Du kannst später alles ändern.</p>${formular()}<button class="haupt" data-tu="eingerichtet">Speichern</button></div>`;
}

/* ---------- Bedienung ---------- */


// Nach einer Auswahl dieselbe Seite an derselben Stelle zeigen, der angetippte Knopf bleibt ausgewählt.
function neuZeichnen(knopf) {
  const y = scrollY;
  jetzt(); scrollTo(0, y); document.querySelector(knopf)?.focus({ preventScroll: true });
}
document.addEventListener('click', ev => {
  const k = ev.target.closest('button'); if (!k) return;
  const d = k.dataset;
  if (d.filmart) { z.einstellungen.film = d.filmart; sichern(); return wechsleArt(d.filmart); }      // geht auch im Training
  if (document.body.classList.contains('im-training')) return;
  if (d.seite) return zeige(d.seite);
  if (d.uebung) return uebung(d.uebung);
  if (d.strecke) return oeffne(() => strecke(d.strecke));
  if (d.vorschlag) { vorschlag = Number(d.vorschlag); return neuZeichnen(`[data-vorschlag="${d.vorschlag}"]`); }
  if (d.lauf) return oeffne(() => laufFormular(Number(d.lauf)));
  if (d.gefuehl) { entwurf.gefuehl = d.gefuehl; return app.querySelectorAll('[data-gefuehl]').forEach(b => b.setAttribute('aria-pressed', b === k)); }
  if (d.schmerz) return waehleSchmerz(k);
  if (d.laufschulter) {      // noch einmal tippen nimmt die Angabe zurück
    const wert = Number(d.laufschulter); entwurf.schulter = entwurf.schulter === wert ? null : wert;
    return app.querySelectorAll('[data-laufschulter]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.laufschulter) === entwurf.schulter));
  }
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
    else e[d.setze] = w;
    sichern();
    return neuZeichnen(`[data-setze="${d.setze}"][data-wert="${CSS.escape(d.wert)}"]`);
  }
  switch (d.tu) {
    case 'vorbereiten': return vorbereiten();
    case 'zurueck': return zeige('heute');
    case 'laufangaben': zeige('einstellungen'); return document.getElementById('laufangaben').scrollIntoView();
    case 'einen-zurueck': return einenZurueck();
    case 'heute-laufen': vorschlag = 0; return oeffne(heuteLaufen);
    case 'strecken': {
      const orte = W.starts(z.strecken), e = z.einstellungen;
      offen = new Set(orte.length === 1 ? orte : orte.filter(o => o === e.startort));
      return oeffne(alleStrecken);
    }
    case 'nehme': return merkeVor(streckeVon(d.id).km, d.id);
    case 'ohne-strecke': return merkeVor(L.empfehlung(z.einstellungen, z.laeufe).laeufe[vorschlag].km);
    case 'gelaufen': { const km = streckeVon(d.id).km; return oeffne(() => laufFormular(null, { km, strecke: d.id, art: z.vorgemerkt?.strecke === d.id ? z.vorgemerkt.art : artFuer(km).art })); }
    case 'vorgemerkt-ja': return oeffne(() => laufFormular(null, z.vorgemerkt));
    case 'vorgemerkt-nein': z.vorgemerkt = null; sichern(); return zeige('laufen');
    case 'alle-laeufe': return oeffne(alleLaeufe);
    case 'laeufe-ausgeben': return S.gibLaeufeAus(z);
    case 'lauf-neu': return oeffne(() => laufFormular(null));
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
// „toggle“ steigt nicht auf, deshalb schon beim Absteigen abfangen.
document.addEventListener('toggle', ev => {
  const g = ev.target, o = g.dataset?.start;
  if (!o) return;
  if (g.open) offen.add(o); else offen.delete(o);
  if (!g.open && g.getBoundingClientRect().top < 0) g.scrollIntoView();      // mitten in der Liste zugeklappt
}, true);
document.addEventListener('change', async ev => {
  const d = ev.target.dataset;
  if (d.zeit) {
    // Nur merken, nicht neu zeichnen: Sonst schließt sich das Uhrzeitrad auf dem iPhone.
    if (/^\d\d:\d\d$/.test(ev.target.value)) { z.einstellungen[d.zeit] = ev.target.value; sichern(); } else ev.target.value = z.einstellungen[d.zeit];
    return;
  }
  if ('rennen' in d) {
    const e = z.einstellungen;
    e.rennen = /^\d{4}-\d\d-\d\d$/.test(ev.target.value) ? ev.target.value : null;
    document.getElementById('rennfelder').hidden = !e.rennen;
    return sichern();
  }
  if ('zielzeit' in d) { z.einstellungen.zielzeit = Number(ev.target.value) || null; return sichern(); }
  if ('laengster' in d) {
    const km = zahlAus(ev.target.value);
    z.einstellungen.laengster = km >= 1 && km <= 60 ? km : null;
    ev.target.value = z.einstellungen.laengster === null ? '' : L.alsKm(km);
    z.einstellungen.laengsterAm = z.einstellungen.laengster === null ? null : K.tagSchluessel(new Date());
    return sichern();
  }
  if (ev.target.id === 'laufStrecke') {
    // Die Kilometer der Strecke übernehmen, außer es steht schon etwas Eigenes da.
    const feld = document.getElementById('laufKm'), km = streckeVon(ev.target.value)?.km ?? null;
    if (km && (!feld.value.trim() || zahlAus(feld.value) === entwurf.kmVorher)) feld.value = L.alsKm(km);
    entwurf.kmVorher = km; return;
  }
  if (d.tu === 'kurz') { kurz = ev.target.checked; zeige('heute', false); }
  if (d.tu === 'ohne') { z.ohneHanteln = ev.target.checked ? K.tagSchluessel(new Date()) : null; sichern(); zeige('heute', false); }
  if (d.tu === 'einlesen' && ev.target.files[0]) {
    try {
      const inhalt = await ev.target.files[0].text(), roh = JSON.parse(inhalt), touren = W.pruefeStrecken(roh), alte = S.pruefeLaeufe(roh);
      if (alte) return nimmLaeufe(alte);
      if (touren) {
        z.strecken = touren; sichern(); meldung = `${touren.strecken.length} Strecken sind eingelesen.`; return zeige('laufen');
      }
      const neu = S.liesEin(inhalt);
      if (confirm(`Sicherung mit ${neu.verlauf.length} Trainings und ${neu.laeufe.length} Läufen einlesen? Der jetzige Stand auf diesem Gerät wird ersetzt.`)) { neu.strecken ??= z.strecken; z = neu; z.eingerichtet = true; sichern(); zeige('verlauf'); }
    } catch { alert('Diese Datei passt nicht zu Turnstunde. Wähle eine Datei, die mit „turnstunde-“ beginnt.'); }
    ev.target.value = '';
  }
});

if (z.eingerichtet) zeige('heute'); else einrichten();
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  navigator.serviceWorker.register('sw.js');
  // Filme nach und nach aufs Gerät holen, die gewählte Darstellung zuerst. Danach läuft alles ohne Netz.
  navigator.serviceWorker.ready.then(r => setTimeout(() => r.active.postMessage({ filme: filmListe(UEBUNGEN) }), 3000));
}
