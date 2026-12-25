import { UEBUNGEN } from './uebungen.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const TAGE_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

// Jede Übung und Stufe gibt es in zwei Darstellungen: „flach“ (Manim) und „raum“ (Blender), gleich lang und im selben Takt.
export const ARTEN = [['flach', 'Einfach'], ['raum', 'Räumlich']];
let art = 'raum';
export const setzeArt = neu => { art = neu; };
const quelle = (name, endung) => `medien/${art}/${name}.${endung}`;
export const filmName = (id, stufe) => `${id}-${UEBUNGEN[id].stufen[stufe].film ?? stufe}`;
export const filmListe = uebungen => ARTEN.map(([a]) => a).sort(a => (a === art ? -1 : 1))
  .flatMap(a => [...new Set(Object.entries(uebungen).flatMap(([id, u]) => u.stufen.map((_, i) => filmName(id, i))))].flatMap(n => ['mp4', 'jpg'].map(e => `medien/${a}/${n}.${e}`)));

export function film(id, stufe, { wahl = true, andereSeite = false } = {}) {
  const name = filmName(id, stufe);
  return `<figure class="film${andereSeite ? ' andere-seite' : ''}">
    <video data-film="${name}" src="${quelle(name, 'mp4')}" poster="${quelle(name, 'jpg')}" muted loop playsinline autoplay aria-label="Animation der Übung"></video>
    ${wahl ? `<div class="filmart" role="group" aria-label="Darstellung der Animation">${ARTEN.map(([a, n]) => `<button data-filmart="${a}" aria-pressed="${a === art}">${n}</button>`).join('')}</div>` : ''}
  </figure>`;
}
// Tauscht laufende Filme an derselben Stelle der Bewegung aus. Angehaltene bleiben angehalten.
export function wechsleArt(neu) {
  setzeArt(neu);
  document.querySelectorAll('[data-filmart]').forEach(b => b.setAttribute('aria-pressed', b.dataset.filmart === art));
  document.querySelectorAll('[data-film]').forEach(v => {
    const stelle = v.currentTime, lief = !v.closest('.angehalten');       // nicht v.paused: Der alte Film lädt vielleicht noch
    v.autoplay = lief;
    v.poster = quelle(v.dataset.film, 'jpg'); v.src = quelle(v.dataset.film, 'mp4');
    v.addEventListener('loadedmetadata', () => { v.currentTime = stelle; }, { once: true });
    if (lief) v.play().catch(() => {});
  });
}

const ZAHLWORT = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
// „2 × 5 kg“ soll die Stimme als „zwei mal fünf Kilo“ sprechen.
export const sprechbar = s => s.replace(/(\d+) × (\d+) kg/g, (_, a, b) => `${ZAHLWORT[a] ?? a}mal ${ZAHLWORT[b] ?? b} Kilo`).replace(/(\d+) kg/g, (_, a) => `${ZAHLWORT[a] ?? a} Kilo`);
