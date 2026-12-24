export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const TAGE_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

// Animationen je Übung und Stufe. Nur zeigen, was wirklich zur Stufe passt.
const FILME = { liegestuetz: { 1: 'liegestuetz-erhoeht' }, rudern: { 0: 'rudern' } };
export const film = (id, stufe) => {
  const f = FILME[id]?.[stufe];
  return f ? `<video class="film" src="medien/${f}.mp4" poster="medien/${f}.jpg" muted loop playsinline autoplay aria-label="Animation der Übung"></video>` : '';
};

const ZAHLWORT = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
// „2 × 5 kg“ soll die Stimme als „zwei mal fünf Kilo“ sprechen.
export const sprechbar = s => s.replace(/(\d+) × (\d+) kg/g, (_, a, b) => `${ZAHLWORT[a] ?? a}mal ${ZAHLWORT[b] ?? b} Kilo`).replace(/(\d+) kg/g, (_, a) => `${ZAHLWORT[a] ?? a} Kilo`);
