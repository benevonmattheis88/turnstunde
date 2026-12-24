import { UEBUNGEN } from './uebungen.js';
import * as P from './plan.js';
import * as S from './speicher.js';
import { Ton } from './ton.js';
import { starteAblauf } from './ablauf.js';
import { esc, film, filmListe, setzeArt, wechsleArt, ARTEN, TAGE, TAGE_LANG } from './html.js';

const app = document.getElementById('app'), leiste = document.getElementById('leiste');
let z = S.lade(), seite = 'heute', kurz = false, probe = null;
const sichern = () => S.sichere(z);
const tagText = d => new Date(d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' });
const liste = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} und ${a.at(-1)}`);

const BEREICHE = [['heute', 'Heute'], ['uebungen', 'Übungen'], ['verlauf', 'Verlauf'], ['einstellungen', 'Einstellungen']];
function zeige(neu, oben = true) {
  probe?.ende(); probe = null;
  setzeArt(z.einstellungen.film);
  seite = neu;
  leiste.hidden = false;
  leiste.innerHTML = BEREICHE.map(([id, n]) => `<button data-seite="${id}"${id === seite ? ' aria-current="page"' : ''}>${n}</button>`).join('');
  app.innerHTML = `<div class="seite">${({ heute, uebungen, verlauf, einstellungen })[seite]()}</div>`;
  if (oben) scrollTo(0, 0);
}
const training = () => P.baueTraining({ einstellungen: z.einstellungen, staende: z.staende, verlauf: z.verlauf, minuten: kurz ? 10 : z.einstellungen.minuten });

/* ---------- Heute ---------- */

function wochenleiste() {
  const e = z.einstellungen, jetzt = new Date();
  const erledigt = P.inDieserWoche(z.verlauf, jetzt).map(v => P.wochentag(new Date(v.datum)));
  const plan = P.vorschlagTage(e);
  return `<ol class="woche">${TAGE.map((t, i) => {
    const lauf = e.langerLauf === i ? 'Langer Lauf' : e.lauftage.includes(i) ? 'Lauf' : '';
    const kraft = erledigt.includes(i) ? 'Geschafft' : plan.includes(i) ? 'Kraft' : '';
    return `<li class="${erledigt.includes(i) ? 'fertig' : plan.includes(i) ? 'plan' : ''}${i === P.wochentag(jetzt) ? ' heute' : ''}"><b>${t}</b><span>${kraft}</span><span>${lauf}</span></li>`;
  }).join('')}</ol>`;
}

function heute() {
  const t = training(), n = P.inDieserWoche(z.verlauf, new Date()).length, e = z.einstellungen;
  const zeile = u => {
    const st = P.standVon(z.staende, u.id), s = P.stufeVon(u.id, st), d = UEBUNGEN[u.id];
    return `<li><button data-uebung="${u.id}"><span><b>${esc(d.name)}</b><br>${esc(s.name)}</span><span>${st.getestet ? `${u.saetze} × ${st.ziel}${d.zeit ? ' s' : ''}` : `${u.saetze} ${u.saetze === 1 ? 'Satz' : 'Sätze'}`}</span></button></li>`;
  };
  return `
    <h1 class="gross">Training ${t.typ}<br>${Math.round(t.dauer / 60)} Minuten</h1>
    <p>${n >= e.proWoche ? 'Dein Wochenziel ist geschafft. Ein weiteres Training ist möglich, aber nicht nötig.' : `${n} von ${e.proWoche} Trainings diese Woche geschafft.`}</p>
    ${wochenleiste()}
    ${z.laufend ? '<div class="hinweis"><p>Ein Training ist noch offen.</p><button data-tu="fortsetzen">Fortsetzen</button> <button data-tu="verwerfen">Verwerfen</button></div>' : ''}
    ${e.minuten > 10 ? `<label class="schalter"><input type="checkbox" data-tu="kurz"${kurz ? ' checked' : ''}> Heute nur 10 Minuten</label>` : ''}
    <ul class="plan">${t.uebungen.map(zeile).join('')}</ul>
    <div class="unten"><button class="haupt" data-tu="vorbereiten">Training starten</button></div>`;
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

function schliesseAb(t, lauf) {
  const gruppen = new Map();
  for (const e of lauf.ergebnisse) gruppen.set(e.id, [...(gruppen.get(e.id) || []), e]);
  const aenderungen = [];
  for (const [id, saetze] of gruppen) {
    const r = P.steigere(id, P.standVon(z.staende, id), saetze);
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
  return `<h1 class="gross">Übungen</h1>${Object.entries(GRUPPEN).map(([g, n]) => `<h2>${n}</h2><ul class="plan">${Object.entries(UEBUNGEN).filter(([, u]) => u.gruppe === g).map(([id, u]) => {
    const st = P.standVon(z.staende, id);
    return `<li><button data-uebung="${id}"><span><b>${esc(u.name)}</b><br>${esc(P.stufeVon(id, st).name)}</span><span>Stufe ${st.stufe + 1} von ${u.stufen.length}</span></button></li>`;
  }).join('')}</ul>`).join('')}`;
}
function uebung(id) {
  const u = UEBUNGEN[id], st = P.standVon(z.staende, id), ruht = st.ruheBis && new Date(st.ruheBis) > new Date();
  app.innerHTML = `<div class="seite"><button class="zurueck" data-seite="${seite}">Zurück</button>
    <h1 class="gross">${esc(u.name)}</h1><p>${esc(u.muskeln)}</p>
    ${film(id, st.stufe)}
    <ol class="schritte">${u.schritte.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p><b>Achte darauf:</b> ${esc(u.achte)}</p>
    ${ruht ? `<p class="hinweis warnung">Pausiert bis ${tagText(st.ruheBis)}, weil sie wehtat. <button data-ruhe="${id}">Pause aufheben</button></p>` : ''}
    <h2>Stufen</h2>
    <ol class="stufen">${u.stufen.map((s, i) => `<li class="${i === st.stufe ? 'jetzt' : i < st.stufe ? 'voll' : ''}"><button data-stufe="${i}" data-id="${id}" aria-pressed="${i === st.stufe}"><b>${esc(s.name)}</b><span>${esc(s.geraet)}, ${s.min} bis ${s.max} ${u.zeit ? 'Sekunden' : 'Wdh.'}</span></button></li>`).join('')}</ol>
    <p>Tippe auf eine Stufe, um sie selbst einzustellen.</p></div>`;
  scrollTo(0, 0);
}

/* ---------- Verlauf ---------- */

const schmerzText = u => ({
  sammeln: 'Nach etwa vier Wochen siehst du hier, ob es besser wird.',
  besser: 'Deine Beschwerden haben nachgelassen. Weiter so.',
  gleich: 'Nach sechs Wochen hat sich an deinen Beschwerden wenig geändert. Lass Schulter und Nacken ärztlich oder physiotherapeutisch anschauen.',
  schlechter: 'Deine Beschwerden haben zugenommen. Lass Schulter und Nacken ärztlich anschauen, bevor du steigerst.',
}[u.art]);

function verlauf() {
  const v = [...z.verlauf].reverse();
  const u = P.schmerzVerlauf(z.beschwerden);
  return `<h1 class="gross">Verlauf</h1>
    ${z.einstellungen.schulter ? `<h2>Schulter und Nacken</h2><p class="hinweis${u.art === 'gleich' || u.art === 'schlechter' ? ' warnung' : ''}">${schmerzText(u)}</p>
      ${z.beschwerden.length ? `<p>Letzte Werte (0 bis 10): ${z.beschwerden.slice(-8).map(b => b.wert).join(', ')}</p>` : ''}` : ''}
    <h2>Trainings</h2>
    ${v.length ? `<ul class="historie">${v.slice(0, 60).map(x => `<li><b>${tagText(x.datum)}</b><span>Training ${x.typ}, ${x.minuten} min</span><small>${x.uebungen.map(y => `${esc(UEBUNGEN[y.id].name)} ${y.geschafft.join('/')}`).join(', ')}</small></li>`).join('')}</ul>`
      : '<p>Hier stehen deine Trainings, sobald du das erste abgeschlossen hast.</p>'}`;
}

/* ---------- Einstellungen ---------- */

function auswahl(name, titel, werte, jetzt, hilfe = '') {
  return `<fieldset><legend>${titel}</legend><div class="wahl${werte.length > 6 ? ' tage' : ''}">${werte.map(([w, n]) => `<button data-setze="${name}" data-wert='${JSON.stringify(w)}' aria-pressed="${Array.isArray(jetzt) ? jetzt.includes(w) : jetzt === w}">${n}</button>`).join('')}</div>${hilfe ? `<p>${hilfe}</p>` : ''}</fieldset>`;
}
function formular() {
  const e = z.einstellungen;
  return `
    ${auswahl('proWoche', 'Krafttrainings pro Woche', [1, 2, 3].map(n => [n, n]), e.proWoche)}
    ${auswahl('minuten', 'Dauer', [10, 15, 20, 30].map(n => [n, `${n} min`]), e.minuten)}
    ${auswahl('lauftage', 'An welchen Tagen läufst du?', TAGE.map((t, i) => [i, t]), e.lauftage)}
    ${auswahl('langerLauf', 'Wann ist der lange Lauf?', [...TAGE.map((t, i) => [i, t]), [null, 'keiner']], e.langerLauf, `Vorschlag für Krafttraining: ${liste(P.vorschlagTage(e).map(t => TAGE_LANG[t]))}.`)}
    ${auswahl('beine', 'Beinübungen', [['aus', 'keine'], ['wenig', 'einmal pro Woche'], ['normal', 'jedes Mal']], e.beine, 'Am Tag vor, während und nach dem langen Lauf fallen sie immer weg.')}
    ${auswahl('schulter', 'Schwerpunkt Schulter und Nacken', [[true, 'ja'], [false, 'nein']], e.schulter, 'Mehr Übungen für oberen Rücken, Nacken und tiefe Schultermuskeln, nichts über Kopf. Bei Taubheit, Kribbeln, Kraftverlust, nach einem Unfall oder bei starken Schmerzen in Ruhe zuerst zum Arzt.')}`;
}
function einstellungen() {
  const e = z.einstellungen;
  return `<h1 class="gross">Einstellungen</h1>${formular()}
    ${auswahl('stimme', 'Stimme', [[true, 'an'], [false, 'nur Töne']], e.stimme)}
    ${auswahl('musik', 'Musik', [['eigene', 'aus der App'], ['andere', 'meine eigene läuft'], ['aus', 'keine']], e.musik, 'Mit „meine eigene läuft“ soll zum Beispiel Spotify weiterspielen.')}
    ${e.musik === 'eigene' ? auswahl('lautstaerke', 'Lautstärke der Musik', [[0.25, 'leise'], [0.5, 'mittel'], [0.9, 'laut']], e.lautstaerke) : ''}
    <button data-tu="probe">Stimme und Musik anhören</button>
    ${auswahl('film', 'Animationen', ARTEN.map(([a, n]) => [a, n.toLowerCase()]), e.film, 'Beide zeigen dieselbe Bewegung. Du kannst auch direkt unter jeder Animation umschalten.')}
    <h2>Deine Daten</h2><p>Alles liegt nur auf diesem Gerät. Sichere es ab und zu als Datei.</p>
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
  if (d.schmerz) return waehleSchmerz(k);
  if (d.ruhe) { z.staende[d.ruhe].ruheBis = null; sichern(); return uebung(d.ruhe); }
  if (d.stufe) {
    const stufe = Number(d.stufe);
    z.staende[d.id] = { stufe, ziel: UEBUNGEN[d.id].stufen[stufe].min, getestet: true, unter: 0, ruheBis: null };
    const y = scrollY; sichern(); uebung(d.id); return scrollTo(0, y);
  }
  if (d.setze) {
    const w = JSON.parse(d.wert), e = z.einstellungen;
    if (d.setze === 'lauftage') e.lauftage = e.lauftage.includes(w) ? e.lauftage.filter(x => x !== w) : [...e.lauftage, w].sort();
    else e[d.setze] = w;
    if (d.setze === 'langerLauf' && w !== null && !e.lauftage.includes(w)) e.lauftage = [...e.lauftage, w].sort();
    if (d.setze === 'lauftage' && !e.lauftage.includes(e.langerLauf)) e.langerLauf = null;
    sichern();
    const y = scrollY, sel = `[data-setze="${d.setze}"][data-wert='${d.wert}']`;
    if (z.eingerichtet) zeige('einstellungen', false); else einrichten();
    scrollTo(0, y); document.querySelector(sel)?.focus({ preventScroll: true });
    return;
  }
  switch (d.tu) {
    case 'vorbereiten': return vorbereiten();
    case 'zurueck': return zeige('heute');
    case 'los': return los();
    case 'fortsetzen': return los(z.laufend);
    case 'verwerfen': z.laufend = null; sichern(); return zeige('heute');
    case 'eingerichtet': z.eingerichtet = true; sichern(); navigator.storage?.persist?.(); return zeige('heute');
    case 'ausgeben': return S.gibAus(z);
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
  if (d.tu === 'kurz') { kurz = ev.target.checked; zeige('heute', false); }
  if (d.tu === 'einlesen' && ev.target.files[0]) {
    try {
      const neu = S.liesEin(await ev.target.files[0].text());
      if (confirm(`Sicherung mit ${neu.verlauf.length} Trainings einlesen? Der jetzige Stand auf diesem Gerät wird ersetzt.`)) { z = neu; z.eingerichtet = true; sichern(); zeige('verlauf'); }
    } catch { alert('Diese Datei ist keine Sicherung von Turnstunde. Wähle eine Datei, die mit „turnstunde-“ beginnt.'); }
    ev.target.value = '';
  }
});

if (z.eingerichtet) zeige('heute'); else einrichten();
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  navigator.serviceWorker.register('sw.js');
  // Filme nach und nach aufs Gerät holen, die gewählte Darstellung zuerst. Danach läuft alles ohne Netz.
  navigator.serviceWorker.ready.then(r => setTimeout(() => r.active.postMessage({ filme: filmListe(UEBUNGEN) }), 3000));
}
