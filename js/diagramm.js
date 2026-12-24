// Kurven für Fortschritt und Beschwerden als SVG. Zeit läuft nach rechts, im echten Abstand der Tage.
import { esc } from './html.js';

const kurzTag = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const B = 340, RECHTS = 14, OBEN = 12;

function lage(punkte, y, links = 8) {
  const t = punkte.map(p => +new Date(p.datum)), a = Math.min(...t), z = Math.max(...t);
  return punkte.map((p, i) => ({ ...p, x: z === a ? B - RECHTS : links + (t[i] - a) / (z - a) * (B - RECHTS - links), y: y(p.wert) }));
}
const pfad = p => p.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('');

// linien: [{ wert, text }] sind die waagerechten Hilfslinien, beschriftet im linken Rand. punkte: [{ datum, wert, text }], text erscheint beim Antippen.
export function diagramm({ punkte, von, bis, linien, hoehe = 150, name, rand }) {
  const y = w => OBEN + (bis - w) / (bis - von) * (hoehe - OBEN - 12), p = lage(punkte, y, rand + 8), letzter = p.at(-1);
  return `<figure class="diagramm" data-diagramm>
    <p class="ablesen" aria-live="polite"><b>${esc(letzter.text)}</b> <span>${kurzTag(letzter.datum)}</span></p>
    <svg viewBox="0 0 ${B} ${hoehe}" role="img" tabindex="0" aria-label="${esc(name)}. ${esc(`Von ${p[0].text} am ${kurzTag(p[0].datum)} bis ${letzter.text} am ${kurzTag(letzter.datum)}.`)}">
      ${linien.map(l => `<line class="netz" x1="${rand}" x2="${B}" y1="${y(l.wert).toFixed(1)}" y2="${y(l.wert).toFixed(1)}"/><text x="0" y="${(y(l.wert) + 4).toFixed(1)}">${esc(l.text)}</text>`).join('')}
      <line class="faden" y1="${OBEN - 8}" y2="${hoehe - 8}" x1="0" x2="0" hidden/>
      <path d="${pfad(p)}"/>
      ${p.map((q, i) => `<circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="${i === p.length - 1 ? 5.5 : p.length > 20 ? 0 : 3.5}" data-text="${esc(q.text)}" data-tag="${kurzTag(q.datum)}"/>`).join('')}
    </svg>
    <figcaption><span>${kurzTag(p[0].datum)}</span><span>${p.length > 1 ? kurzTag(letzter.datum) : ''}</span></figcaption></figure>`;
}

// Kleine Fassung für Listen, ohne Beschriftung. Der Wert steht daneben als Text.
export function minikurve(punkte) {
  const w = punkte.map(p => p.wert), von = Math.floor(Math.min(...w)), bis = Math.max(von + 1, Math.ceil(Math.max(...w)));
  const p = lage(punkte, x => 4 + (bis - x) / (bis - von) * 26).map(q => ({ ...q, x: q.x / B * 84 }));
  return `<svg class="mini" viewBox="0 0 88 34" aria-hidden="true"><path d="${pfad(p)}"/><circle cx="${p.at(-1).x.toFixed(1)}" cy="${p.at(-1).y.toFixed(1)}" r="3.5"/></svg>`;
}

// Finger oder Maus: der nächste Tag rastet ein, der Wert steht über der Kurve. Mit der Tastatur gehen die Pfeiltasten.
function waehle(svg, i) {
  const k = [...svg.querySelectorAll('circle')], c = k[i], faden = svg.querySelector('.faden'), text = svg.closest('figure').querySelector('.ablesen');
  k.forEach(n => n.classList.toggle('dran', n === c)); svg.dataset.i = i;
  faden.removeAttribute('hidden'); faden.setAttribute('x1', c.getAttribute('cx')); faden.setAttribute('x2', c.getAttribute('cx'));
  text.querySelector('b').textContent = c.dataset.text; text.querySelector('span').textContent = c.dataset.tag;
}
function zeiger(ev) {
  const svg = ev.target.closest?.('[data-diagramm] svg'); if (!svg) return;
  const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * B, d = [...svg.querySelectorAll('circle')].map(c => Math.abs(c.getAttribute('cx') - x));
  waehle(svg, d.indexOf(Math.min(...d)));
}
document.addEventListener('pointerdown', zeiger);
document.addEventListener('pointermove', zeiger);
document.addEventListener('keydown', ev => {
  const svg = ev.target.closest?.('[data-diagramm] svg'), schritt = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!svg || !schritt) return;
  const n = svg.querySelectorAll('circle').length; ev.preventDefault();
  waehle(svg, Math.min(n - 1, Math.max(0, Number(svg.dataset.i ?? n - 1) + schritt)));
});
