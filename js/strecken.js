// Laufstrecken mit Karte. Sie kommen aus einer eigenen Datei, die nur auf dem Gerät liegt:
// So steht im öffentlichen Quelltext nicht, wo jemand läuft. Koordinaten sind Meter, x nach Osten, y nach Süden.
import { esc } from './html.js';

const LINIE = /^-?\d{1,6},-?\d{1,6}( -?\d{1,6},-?\d{1,6})+$/;
const text = (x, n) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, n) : null);
const linie = x => (typeof x === 'string' && x.length < 40000 && LINIE.test(x) ? x : null);
const zahl = x => Number.isFinite(x);
const anteil = x => (zahl(x) ? Math.min(1, Math.max(0, x)) : 0);
const eins = km => Math.round(km * 10) / 10;

// Nimmt nur an, was gezeichnet werden kann. Liefert null, wenn keine brauchbare Strecke dabei ist.
export function pruefeStrecken(roh) {
  if (roh?.art !== 'turnstunde-strecken' || !Array.isArray(roh.strecken)) return null;
  const strecken = roh.strecken.slice(0, 200)
    .filter(s => /^[a-z0-9-]{1,60}$/.test(s?.id) && text(s.name, 80) && text(s.start, 60) && zahl(s.km) && s.km >= 0.5 && s.km <= 100 && linie(s.linie))
    .map(s => ({
      id: s.id, name: text(s.name, 80), start: text(s.start, 60), zusatz: text(s.zusatz, 40), km: eins(s.km), linie: s.linie, anteil: anteil(s.anteil), ufer: anteil(s.ufer),
      rennkm: (Array.isArray(s.rennkm) ? s.rennkm : []).filter(r => zahl(r?.[0]) && zahl(r?.[1])).map(r => [eins(r[0]), eins(r[1])]),
      stationen: (Array.isArray(s.stationen) ? s.stationen : []).filter(o => text(o?.name, 80) && zahl(o.km)).map(o => ({ name: text(o.name, 80), km: eins(o.km) })),
    }));
  if (!strecken.length) return null;
  return {
    art: roh.art, version: 1, quelle: text(roh.quelle, 120), hinweis: text(roh.hinweis, 300), rennen: linie(roh.rennen), strecken,
    wasser: (Array.isArray(roh.wasser) ? roh.wasser : []).map(f => (Array.isArray(f) ? f.filter(linie) : [])).filter(f => f.length),
    orte: (Array.isArray(roh.orte) ? roh.orte : []).filter(o => text(o?.name, 40) && zahl(o.x) && zahl(o.y)).map(o => ({ name: text(o.name, 40), x: o.x, y: o.y, gebiet: o.gebiet === true })),
  };
}
// Freier Vermerk aus der Datei, zum Beispiel mit wem man läuft. Am Startort steht er, wenn ihn dort eine Strecke trägt.
export const zusatzAb = (d, start) => d.strecken.find(s => s.start === start && s.zusatz)?.zusatz ?? null;
export const starts = d => [...new Set(d.strecken.map(s => s.start))].sort((a, b) => a.localeCompare(b, 'de'));

// Für die ganze Liste: je Startort alle Strecken, kurze zuerst, nach Länge unterteilt.
const LAENGEN = [['Bis 6 km', 6], ['6 bis 10 km', 10], ['10 bis 15 km', 15], ['Über 15 km', Infinity]];
export const gruppen = d => starts(d).map(start => {
  const strecken = d.strecken.filter(s => s.start === start).sort((a, b) => a.km - b.km);
  return { start, zusatz: zusatzAb(d, start), strecken, laengen: LAENGEN.map(([titel, bis], i) => ({ titel, strecken: strecken.filter(s => s.km <= bis && s.km > (LAENGEN[i - 1]?.[1] ?? 0)) })).filter(l => l.strecken.length) };
});

// Beste zuerst: Die Länge zählt am meisten, dann der Anteil am Wasser und auf der Rennstrecke. Zu lang ist schlechter als zu kurz.
const wert = (s, km) => Math.abs(s.km - km) + (1 - s.ufer) + 0.35 * (1 - s.anteil) + (s.km > km * 1.05 ? 0.5 : 0);
// bis: weiter soll es nicht gehen. zuletzt: Kennungen der letzten Läufe, damit nicht immer dieselbe Runde vorn steht.
// genau ist false, wenn nichts zur Länge passt und nur die nächstliegenden Strecken da sind.
export function passende(d, km, { start = null, bis = Infinity, zuletzt = [] } = {}) {
  const alle = d.strecken.filter(s => (!start || s.start === start) && s.km <= bis + 0.05), nah = alle.filter(s => Math.abs(s.km - km) <= Math.max(1, km * 0.1) + 0.01);
  const w = s => wert(s, km) + (zuletzt.includes(s.id) ? 0.6 : 0);
  return nah.length ? { genau: true, strecken: nah.sort((a, b) => w(a) - w(b)) } : { genau: false, strecken: alle.sort((a, b) => Math.abs(a.km - km) - Math.abs(b.km - km)).slice(0, 3) };
}
// „Kilometer 3 bis 5 und 10 bis 17“
export const rennteile = s => {
  const t = s.rennkm.map(([a, b]) => [Math.round(a), Math.round(b)]).filter(([a, b]) => b > a).map(([a, b]) => `${a} bis ${b}`);
  return t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')} und ${t.at(-1)}`;
};

const punkte = l => l.split(' ').map(p => p.split(',').map(Number));
// Punkte bei jedem vollen Kilometer. Die Linie ist leicht geglättet, deshalb wird auf die angegebene Länge umgerechnet.
export function kilometer(s, schritt = 1) {
  const p = punkte(s.linie), l = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), alle = l.reduce((a, b) => a + b, 0), aus = [];
  let m = 0, k = schritt;
  l.forEach((d, i) => {
    while (d && k < s.km - 0.2 && k / s.km * alle <= m + d) {
      const f = (k / s.km * alle - m) / d;
      aus.push({ km: k, x: p[i][0] + (p[i + 1][0] - p[i][0]) * f, y: p[i][1] + (p[i + 1][1] - p[i][1]) * f }); k += schritt;
    }
    m += d;
  });
  return aus;
}
// Ausschnitt um die Strecke herum. von und bis begrenzen das Verhältnis von Höhe zu Breite.
function ausschnitt(p, von, bis, rand) {
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  let x = Math.min(...xs) - rand, y = Math.min(...ys) - rand, b = Math.max(...xs) + rand - x, h = Math.max(...ys) + rand - y;
  const hoch = Math.min(bis, Math.max(von, h / b));
  if (h / b < hoch) { y -= (b * hoch - h) / 2; h = b * hoch; } else if (h / b > hoch) { x -= (h / hoch - b) / 2; b = h / hoch; }
  return [x, y, b, h];
}
const flaeche = r => `M${r.replaceAll(' ', 'L')}Z`;

// Kleines Bild für Listen: nur Wasser, Strecke und Start. Der Name steht daneben, deshalb wird es nicht vorgelesen.
export const VORSCHAU = 112;         // Breite in Bildpunkten, passend zu css/app.css
export function vorschau(d, s) {
  const p = punkte(s.linie), [x, y, b, h] = ausschnitt(p, 0.8, 0.8, 200), e = b / VORSCHAU;
  return `<svg class="vorschau" viewBox="${[x, y, b, h].map(Math.round).join(' ')}" aria-hidden="true">${d.wasser.map(f => `<path class="wasser" d="${f.map(flaeche).join('')}"/>`).join('')}<polyline class="lauf" points="${s.linie}" stroke-width="${Math.round(2.6 * e)}"/><circle class="start" cx="${p[0][0]}" cy="${p[0][1]}" r="${Math.round(4 * e)}" stroke-width="${Math.round(1.5 * e)}"/></svg>`;
}
export function karte(d, s) {
  const p = punkte(s.linie), [x, y, b, h] = ausschnitt(p, 0.6, 1.25, 260);               // weder Streifen noch Turm
  const e = b / 350, n = v => v.toFixed(1), marken = kilometer(s, s.km > 13 ? 2 : 1);     // e: so viele Meter sind ein Bildpunkt auf dem iPhone
  const drin = o => o.x > x + 10 * e && o.x < x + b - 10 * e && o.y > y + 16 * e && o.y < y + h - 6 * e;
  // Ortsnamen: von mehreren Plätzen den nehmen, der Strecke, Kilometer und andere Namen am wenigsten verdeckt.
  const spur = p.slice(1).flatMap((q, i) => { const t = Math.max(1, Math.ceil(Math.hypot(q[0] - p[i][0], q[1] - p[i][1]) / (6 * e))); return Array.from({ length: t }, (_, j) => [p[i][0] + (q[0] - p[i][0]) * j / t, p[i][1] + (q[1] - p[i][1]) * j / t]); });
  const belegt = [];
  const kosten = k => (k[0] < x || k[2] > x + b || k[1] < y || k[3] > y + h ? 1000 : 0)
    + belegt.filter(c => c[0] < k[2] && c[2] > k[0] && c[1] < k[3] && c[3] > k[1]).length * 60
    + [...marken.map(m => [m.x, m.y]), p[0]].filter(([u, v]) => u > k[0] - 8 * e && u < k[2] + 8 * e && v > k[1] - 8 * e && v < k[3] + 8 * e).length * 60
    + spur.filter(([u, v]) => u > k[0] && u < k[2] && v > k[1] && v < k[3]).length;
  const ort = o => {
    const br = o.name.length * 6.9 * e, ho = 13 * e, ab = 7 * e, plaetze = o.gebiet ? [[-br / 2, -ho / 2]] : [[ab, -ho / 2], [-ab - br, -ho / 2], [-br / 2, -ab - ho], [-br / 2, ab], [ab, -ab - ho], [ab, ab], [-ab - br, -ab - ho], [-ab - br, ab], [-br / 2, -3 * ab - ho], [-br / 2, 3 * ab]];
    const k = plaetze.map(([u, v]) => [o.x + u, o.y + v, o.x + u + br, o.y + v + ho]).map(k => [kosten(k), k]).sort((m, n) => m[0] - n[0])[0];
    if (k[0] >= (o.gebiet ? 20 : 60)) return '';
    belegt.push(k[1]);
    return `${o.gebiet ? '' : `<circle class="ort" cx="${n(o.x)}" cy="${n(o.y)}" r="${n(2.5 * e)}"/>`}<text class="ort" x="${n((k[1][0] + k[1][2]) / 2)}" y="${n(k[1][1] + 10.5 * e)}" text-anchor="middle" font-size="${n(12 * e)}" stroke-width="${n(3 * e)}">${esc(o.name)}</text>`;
  };
  return `<figure class="karte"><svg viewBox="${n(x)} ${n(y)} ${n(b)} ${n(h)}" role="img" aria-label="${esc(`Karte: ${s.name}, ${String(s.km).replace('.', ',')} km, Start ${s.start}`)}">
    ${d.wasser.map(f => `<path class="wasser" d="${f.map(flaeche).join('')}"/>`).join('')}
    ${d.rennen ? `<polyline class="rennen" points="${d.rennen}" stroke-width="${n(9 * e)}"/>` : ''}
    <polyline class="lauf" points="${s.linie}" stroke-width="${n(3.5 * e)}"/>
    ${d.orte.filter(drin).map(ort).join('')}
    ${marken.map(m => `<circle class="marke" cx="${n(m.x)}" cy="${n(m.y)}" r="${n(8 * e)}" stroke-width="${n(1.5 * e)}"/><text class="marke" x="${n(m.x)}" y="${n(m.y + 3.8 * e)}" text-anchor="middle" font-size="${n(10.5 * e)}">${m.km}</text>`).join('')}
    <circle class="start" cx="${p[0][0]}" cy="${p[0][1]}" r="${n(7 * e)}" stroke-width="${n(2.5 * e)}"/>
  </svg><figcaption>${d.rennen ? '<span class="gelb">Halbmarathon</span>' : ''}<span class="rot">Start</span><span>${esc(d.quelle ?? '')}</span></figcaption></figure>`;
}
