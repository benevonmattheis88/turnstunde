// Führt durch ein Training: Aufwärmen, Sätze im Takt, Pausen mit Rückfrage. Läuft ohne Berührung durch.
import { UEBUNGEN } from './uebungen.js';
import { BEREIT, WECHSEL, TEST_MAX, TEST_MAX_ZEIT } from './plan.js';
import { esc, film, sprechbar } from './html.js';

const SCHNELL = Math.min(60, Math.max(1, Number(new URLSearchParams(location.search).get('schnell')) || 1));   // nur zum Ausprobieren
const weich = x => x * x * (3 - 2 * x);

export function starteAblauf({ wurzel, training, ton, fortsetzen, merke, fertig, abbruch }) {
  const schritte = training.schritte;
  const lauf = fortsetzen || { index: 0, ergebnisse: [], sekunden: 0 };
  let phase = '', t = 0, dauer = 0, wdh = 0, seite = 1, ersteSeite = 0, takt = -1, letzteSekunde = -1;
  let pausiert = false, zuletzt = null, bild = 0, sperre = null, zu = false;

  wurzel.innerHTML = `
  <section class="halle">
    <div class="pegel" aria-hidden="true"></div>
    <header>
      <ol class="saetze" aria-hidden="true">${schritte.filter(s => s.art === 'satz').map(() => '<li></li>').join('')}</ol>
      <button class="leise" data-tu="ende">Beenden</button>
    </header>
    <div class="buehne"></div>
    <footer></footer>
    <p class="nur-vorlesen" aria-live="polite" aria-atomic="true"></p>
  </section>`;
  const $ = s => wurzel.querySelector(s);
  const halle = $('.halle'), pegel = $('.pegel'), buehne = $('.buehne'), fuss = $('footer'), ansage = $('.nur-vorlesen');

  const schritt = () => schritte[lauf.index];
  const daten = s => ({ u: UEBUNGEN[s.id], st: UEBUNGEN[s.id].stufen[s.stufe] });
  const setzePegel = p => { pegel.style.transform = `translateY(${(100 - 100 * p).toFixed(2)}%)`; };
  const schreib = (sel, text) => { const n = buehne.querySelector(sel); if (n && n.textContent !== String(text)) n.textContent = text; };

  async function wachBleiben() {
    try { if (!sperre || sperre.released) sperre = await navigator.wakeLock?.request('screen'); } catch { sperre = null; }
  }
  const sichtbar = () => { if (document.visibilityState === 'visible') { wachBleiben(); ton.ctx?.resume(); } else if (!pausiert) halteAn(true); };

  function zielText(s) {
    const { u, st } = daten(s);
    if (s.test) return u.zeit ? 'Test: so lange, wie es sauber geht' : 'Test: so viele, wie sauber gehen';
    return `${s.ziel} ${u.zeit ? 'Sekunden' : 'Wiederholungen'}${st.seiten === 2 ? ' je Seite' : ''}`;
  }

  function betrete(neu) {
    phase = neu; t = 0; takt = -1; letzteSekunde = -1;
    const s = schritt();
    halle.dataset.phase = phase;
    [...$('.saetze').children].forEach((li, i) => {
      const fertigeSaetze = schritte.slice(0, lauf.index).filter(x => x.art === 'satz').length;
      li.className = i < fertigeSaetze ? 'voll' : i === fertigeSaetze && s.art === 'satz' ? 'jetzt' : '';
    });
    const knopf = pausiert ? 'Weiter' : 'Anhalten';

    if (phase === 'aufwaermen') {
      dauer = s.s;
      const titel = s.titel || 'Aufwärmen';
      buehne.innerHTML = `<p class="oben">${esc(titel)}</p><h1>${esc(s.name)}</h1><p class="zahl"></p><p class="takt klein">${esc(s.text)}</p>`;
      fuss.innerHTML = `<button data-tu="halt">${knopf}</button><button data-tu="weiter">Überspringen</button>`;
      ansage.textContent = `${titel}: ${s.name}. ${s.text}`;
      ton.sprich(`${s.name}. ${s.text}`, true); ton.musikAn('pause');
    }
    if (phase === 'bereit') {
      const { u, st } = daten(s);
      dauer = BEREIT + (s.test ? 5 : 0);
      setzePegel(u.zeit ? 1 : st.takt.at(-1).pegel);
      buehne.innerHTML = `<p class="oben">Satz ${s.nr} von ${s.von}, ${esc(st.geraet)}</p><h1>${esc(u.name)}, ${esc(st.name)}</h1>${film(s.id, s.stufe)}<p class="zahl"></p><p class="takt klein">${esc(zielText(s))}</p>`;
      fuss.innerHTML = `<button data-tu="halt">${knopf}</button><button data-tu="weiter">Sofort starten</button>`;
      ansage.textContent = `${u.name}, ${st.name}, Satz ${s.nr} von ${s.von}. ${zielText(s)}.`;
      ton.sprich(s.test
        ? `${u.name}, ${sprechbar(st.name)}. ${u.zeit ? 'Halte so lange, wie es sauber geht.' : 'Mach so viele, wie sauber gehen. Hör auf, wenn noch zwei möglich wären.'}`
        : `${u.name}, ${sprechbar(st.name)}. ${zielText(s)}.`, true);
      ton.musikAn('arbeit');
    }
    if (phase === 'arbeit') {
      const { u, st } = daten(s);
      wdh = 0;
      dauer = u.zeit ? (seite === 2 ? ersteSeite : s.test ? st.max + TEST_MAX_ZEIT : s.ziel) : Infinity;
      const nebenText = u.zeit ? `Sekunden${st.seiten === 2 ? `, ${seite === 1 ? 'erste' : 'andere'} Seite` : ''}` : st.seiten === 2 ? `von ${s.test && seite === 1 ? 'offen' : zielZahl()}, ${seite === 1 ? 'erste' : 'andere'} Seite` : s.test ? 'Test, ohne Ziel' : `von ${s.ziel}`;
      buehne.innerHTML = `<h1 class="klein">${esc(u.name)}, ${esc(st.name)}</h1>${film(s.id, s.stufe, { wahl: false, andereSeite: seite === 2 })}<p class="zahl">${u.zeit ? dauer : 0}</p><p class="neben">${esc(nebenText)}</p><p class="takt"></p>`;
      fuss.innerHTML = `<p class="tipp">Fertig? Tippe irgendwohin.</p><button data-tu="halt">${knopf}</button><button data-tu="satzende">Satz beenden</button>`;
      ton.signal('ende');
    }
    if (phase === 'wechsel') {
      dauer = WECHSEL;
      buehne.innerHTML = `<h1>Andere Seite</h1>${film(s.id, s.stufe, { wahl: false, andereSeite: true })}<p class="zahl"></p>`;
      ton.sprich('Andere Seite.', true); ansage.textContent = 'Andere Seite';
    }
    if (phase === 'pause') {
      const e = lauf.ergebnisse.at(-1), danach = schritte[lauf.index + 1], letzter = e.nr === schritte[lauf.index - 1]?.von;
      dauer = danach ? s.s : Infinity;
      const { u } = daten(e);
      let vorschau = '';
      if (danach) {
        const d = daten(danach);
        vorschau = `${s.umpacken ? `<p class="umpacken"><b>Rucksack umpacken:</b> Jetzt kommen ${s.umpacken} kg hinein.</p>` : ''}<div class="danach"><p>Danach: <strong>${esc(d.u.name)}, ${esc(d.st.name)}</strong></p><p>${esc(d.st.geraet)}, ${esc(zielText(danach))}</p>${danach.nr === 1 ? `${film(danach.id, danach.stufe)}<ol>${d.u.schritte.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p>${esc(d.u.achte)}</p>` : ''}</div>`;
        ton.sprich(`Geschafft. Pause. ${letzter ? `Tippe an, wie ${u.zeit ? 'viel' : 'viele'} noch gegangen ${u.zeit ? 'wäre' : 'wären'}. ` : ''}${danach.id !== e.id ? `Danach ${d.u.name}, ${sprechbar(d.st.geraet)}.` : ''}${s.umpacken ? ' Pack dafür den Rucksack um.' : ''}`, true);
      } else ton.sprich('Geschafft. Das war der letzte Satz. Tippe noch an, wie viele gegangen wären.', true);
      const fehlt = danach ? [] : ohneAntwort().filter(x => x.id !== e.id);
      buehne.innerHTML = `
        <div class="pausenkopf"><h1>${danach ? 'Pause' : 'Letzter Satz geschafft'}</h1>${danach ? '<p class="zahl mittel"></p>' : ''}</div>
        <div class="rueckfrage">
          <div class="zaehler"><span id="g">${esc(u.name)} geschafft</span><button data-tu="minus" aria-label="Einer weniger">−</button><output aria-labelledby="g">${e.geschafft}</output><button data-tu="plus" aria-label="Einer mehr">+</button></div>
          ${frage(e, u.zeit ? 'Wie viel wäre noch gegangen?' : 'Wie viele wären noch gegangen?')}
          <button class="weh" data-tu="weh" aria-pressed="${e.schmerz}">Das tat weh</button>
        </div>
        ${fehlt.length ? `<div class="rueckfrage"><p><b>Und bei diesen Übungen?</b> Ohne Antwort bleibt das Ziel, wie es ist.</p>${fehlt.map(x => frage(x, UEBUNGEN[x.id].name)).join('')}</div>` : ''}${vorschau}`;
      fuss.innerHTML = danach
        ? `<button data-tu="laenger">20 Sekunden mehr</button><button data-tu="weiter">Weiter</button>`
        : '<button class="haupt" data-tu="weiter">Training abschließen</button>';
      ansage.textContent = danach ? 'Pause' : 'Letzter Satz geschafft';
      setzePegel(1); ton.musikAn('pause');
    }
    buehne.scrollTop = 0;
    zeichne();
    if (pausiert) buehne.querySelectorAll('video').forEach(v => v.pause());
  }

  function frage(e, titel) {
    const { zeit } = UEBUNGEN[e.id], nr = lauf.ergebnisse.indexOf(e);
    return `<fieldset><legend>${esc(titel)}</legend>
      ${[[0, zeit ? 'Nichts' : 'Keine'], [1, zeit ? 'Etwas' : '1 bis 2'], [3, zeit ? 'Viel' : '3 oder mehr']].map(([w, n]) => `<button data-tu="reserve" data-nr="${nr}" data-wert="${w}" aria-pressed="${e.reserve === w}">${n}</button>`).join('')}
    </fieldset>`;
  }
  // Je Übung der Satz, zu dem noch eine Antwort fehlt: alles geschafft, aber nie gesagt, wie schwer es war.
  function ohneAntwort() {
    const gruppen = new Map();
    for (const e of lauf.ergebnisse) gruppen.set(e.id, [...(gruppen.get(e.id) ?? []), e]);
    return [...gruppen.values()].map(g => {
      const test = g.find(e => e.test);
      if (g.some(e => e.schmerz)) return null;
      if (test) return test.automatisch && test.reserve === null ? test : null;
      return g.every(e => e.reserve === null && e.geschafft === e.ziel) ? g.at(-1) : null;
    }).filter(Boolean);
  }

  const zielZahl = () => {
    const s = schritt(), { st } = daten(s);
    if (seite === 2) return ersteSeite;
    return s.test ? st.max + TEST_MAX : s.ziel;
  };

  function satzEnde(getippt = false) {
    const s = schritt(), { u, st } = daten(s);
    const geschafft = u.zeit ? Math.min(dauer, Math.round(t)) : wdh;
    if (st.seiten === 2 && seite === 1 && geschafft > 0) { ersteSeite = geschafft; seite = 2; betrete('wechsel'); return; }
    ton.signal('ende');
    lauf.ergebnisse.push({ id: s.id, nr: s.nr, stufe: s.stufe, ziel: s.ziel, test: s.test, geschafft: seite === 2 ? Math.min(ersteSeite, geschafft) : geschafft, reserve: null, schmerz: false, automatisch: !getippt });
    seite = 1; ersteSeite = 0;
    weiter();
  }

  function weiter() {
    lauf.index += 1;
    if (lauf.index >= schritte.length) { schliesse(); fertig(lauf); return; }
    merke(lauf);
    beginne();
  }
  function beginne() {
    const s = schritt();
    betrete(s.art === 'satz' ? 'bereit' : s.art);
  }

  function herunter(rest) {
    const sek = Math.ceil(rest);
    schreib('.zahl', Math.max(0, sek));
    if (sek !== letzteSekunde) { if (sek <= 3 && sek > 0 && letzteSekunde !== -1) ton.signal('tick'); letzteSekunde = sek; }
  }

  function zeichne() {
    const s = schritt();
    if (phase === 'aufwaermen') { herunter(dauer - t); setzePegel(t / dauer); }
    if (phase === 'bereit' || phase === 'wechsel') herunter(dauer - t);
    if (phase === 'pause' && dauer !== Infinity) { herunter(dauer - t); setzePegel(1 - t / dauer); }
    if (phase !== 'arbeit') return;
    const { u, st } = daten(s);
    if (u.zeit) {
      herunter(dauer - t); setzePegel(1 - t / dauer);
      schreib('.takt', 'Halten');
      if (takt < 0 && t > dauer / 2) { takt = 0; ton.sprich('Die Hälfte. Ruhig weiteratmen.', true); }
      return;
    }
    const runde = st.takt.reduce((a, p) => a + p.s, 0);
    let rest = t % runde, i = 0;
    while (rest >= st.takt[i].s) { rest -= st.takt[i].s; i++; }
    const p = st.takt[i], vor = st.takt[(i + st.takt.length - 1) % st.takt.length].pegel;
    setzePegel(vor + (p.pegel - vor) * weich(rest / p.s));
    const v = buehne.querySelector('video');
    if (v && v.readyState > 1 && !v.seeking && SCHNELL === 1) {      // Figur und Zählstimme bleiben im selben Takt
      const lang = Math.max(1, Math.round(v.duration / runde)) * runde;      // beim Käfer zeigt ein Film beide Seiten
      const soll = t % lang, ab = Math.abs(v.currentTime - soll);
      if (Math.min(ab, lang - ab) > 0.25) v.currentTime = soll;
    }
    if (i !== takt) {
      takt = i; schreib('.takt', p.name);
      ton.signal(p.name === 'Hoch' ? 'hoch' : p.name === 'Halten' ? 'halten' : 'ab');
    }
  }

  function vorwaerts(dt) {
    t += dt;
    if (phase === 'arbeit') {
      const { u, st } = daten(schritt());
      if (!u.zeit) {
        const runde = st.takt.reduce((a, p) => a + p.s, 0), neu = Math.min(zielZahl(), Math.floor(t / runde + 1e-6));
        if (neu > wdh) { wdh = neu; schreib('.zahl', wdh); ton.sprich(String(wdh), true); }
        if (wdh >= zielZahl()) { satzEnde(); return; }
      } else if (t >= dauer) { satzEnde(); return; }
    } else if (t >= dauer) {
      if (phase === 'bereit' || phase === 'wechsel') betrete('arbeit'); else weiter();
      return;
    }
    zeichne();
  }

  function schleife(jetzt) {
    if (zu) return;
    if (zuletzt !== null && !pausiert) {
      const dt = Math.min(1, (jetzt - zuletzt) / 1000);      // lässt der Browser Bilder aus, geht trotzdem keine Zeit verloren
      lauf.sekunden += dt * SCHNELL;
      vorwaerts(dt * SCHNELL);
    }
    zuletzt = jetzt;
    if (!zu) bild = requestAnimationFrame(schleife);
  }

  function halteAn(ja) {
    pausiert = ja; halle.classList.toggle('angehalten', ja);
    const k = fuss.querySelector('[data-tu=halt]'); if (k) k.textContent = ja ? 'Weiter' : 'Anhalten';
    buehne.querySelectorAll('video').forEach(v => (ja ? v.pause() : v.play().catch(() => {})));
    if (ja) { ton.still(); ton.musikAus(); } else ton.musikAn(['bereit', 'arbeit', 'wechsel'].includes(phase) ? 'arbeit' : 'pause');
  }

  function tippe(ereignis) {
    const k = ereignis.target.closest('[data-tu]');
    if (!k) {      // Mit Hanteln in der Hand trifft man keinen Knopf. Ein Tipp gleich am Anfang ist aber eher ein Versehen.
      if (phase === 'arbeit' && !pausiert && (UEBUNGEN[schritt().id].zeit ? t > 3 : wdh > 0)) satzEnde(true);
      return;
    }
    const e = lauf.ergebnisse.at(-1);
    switch (k.dataset.tu) {
      case 'halt': halteAn(!pausiert); break;
      case 'ende':
        halteAn(true);
        if (confirm(lauf.ergebnisse.length ? 'Training beenden und bisherige Sätze speichern?' : 'Wirklich abbrechen?')) { schliesse(); if (lauf.ergebnisse.length) fertig(lauf); else abbruch(); }
        break;
      case 'weiter': if (pausiert) halteAn(false); if (phase === 'bereit') betrete('arbeit'); else weiter(); break;
      case 'satzende': if (pausiert) halteAn(false); satzEnde(true); break;
      case 'laenger': dauer += 20; break;
      case 'minus': case 'plus':
        e.geschafft = Math.max(0, e.geschafft + (k.dataset.tu === 'plus' ? 1 : -1) * (UEBUNGEN[e.id].zeit ? 5 : 1));
        e.automatisch = false;
        buehne.querySelector('output').textContent = e.geschafft; merke(lauf); break;
      case 'reserve':
        lauf.ergebnisse[k.dataset.nr].reserve = Number(k.dataset.wert);
        k.closest('fieldset').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === k)); merke(lauf); break;
      case 'weh': e.schmerz = !e.schmerz; k.setAttribute('aria-pressed', e.schmerz); merke(lauf); break;
    }
  }

  function schliesse() {
    zu = true; cancelAnimationFrame(bild);
    document.removeEventListener('visibilitychange', sichtbar);
    sperre?.release().catch(() => {}); ton.ende();
  }

  wurzel.querySelector('.halle').addEventListener('click', tippe);
  document.addEventListener('visibilitychange', sichtbar);
  wachBleiben(); beginne();
  bild = requestAnimationFrame(schleife);
}
