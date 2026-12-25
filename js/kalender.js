// Krafttrainings für eine Woche, als Kalenderdatei mit Erinnerung. Läufe stehen nicht darin, die entscheiden sich am Tag selbst.
// Ohne Importe, damit auch kalender.html in Safari nur diese eine Datei braucht.

const TITEL = 'Krafttraining', TEXT = 'Turnstunde über das Symbol auf dem Home-Bildschirm öffnen und auf der Apple Watch das Krafttraining starten.';
const zwei = n => String(n).padStart(2, '0');
export const tagSchluessel = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ausSchluessel = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t); };

// Sieben Tage ab heute, oder im Anschluss an die Woche, die schon im Kalender steht.
// minuten(tag) sagt, wie lang das Training an diesem Tag ist, 0 heißt Pause.
export function woche(e, krafttage, jetzt = new Date(), bis = null, minuten = () => e.minuten) {
  const [h, m] = e.kraftZeit.split(':').map(Number);
  const fuer = ab => [...Array(7).keys()].map(i => plusTage(ab, i)).filter(t => krafttage.includes((t.getDay() + 6) % 7) && minuten(t) > 0)
    .map(t => ({ start: new Date(t.getFullYear(), t.getMonth(), t.getDate(), h, m), minuten: minuten(t) })).filter(t => t.start > jetzt);
  const heute = plusTage(jetzt, 0);
  let ab = bis && ausSchluessel(bis) >= heute ? plusTage(ausSchluessel(bis), 1) : heute;
  let termine = fuer(ab);
  // Ist heute nichts mehr dran, beginnt die Woche morgen. So sind es immer sieben volle Tage.
  if (+ab === +heute && !termine.some(t => tagSchluessel(t.start) === tagSchluessel(heute))) { ab = plusTage(heute, 1); termine = fuer(ab); }
  return { ab: tagSchluessel(ab), bis: tagSchluessel(plusTage(ab, 6)), termine };
}

/* ---------- Übergabe an Safari ---------- */

// Steht hinter dem # der Adresse und verlässt damit das Gerät nicht.
export const packe = (termine, erinnerung) =>
  ['v1', erinnerung ?? 'ohne', ...termine.map(t => `kraft.${tagSchluessel(t.start).replaceAll('-', '')}${zwei(t.start.getHours())}${zwei(t.start.getMinutes())}.${t.minuten}`)].join('_');

export function packeAus(text) {
  const [version, erinnerung, ...rest] = String(text).replace(/^#/, '').split('_');
  if (version !== 'v1' || !/^(ohne|\d{1,3})$/.test(erinnerung) || !rest.length || rest.length > 7) return null;
  const termine = rest.map(r => {
    const m = /^kraft\.(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)\.(\d{1,3})$/.exec(r);
    if (!m) return null;
    const [j, mo, t, h, mi, minuten] = m.slice(1).map(Number), start = new Date(j, mo - 1, t, h, mi);
    return start.getMonth() === mo - 1 && start.getDate() === t && h < 24 && mi < 60 && minuten > 0 ? { start, minuten } : null;
  });
  return termine.every(Boolean) ? { erinnerung: erinnerung === 'ohne' ? null : Number(erinnerung), termine } : null;
}

/* ---------- Kalenderdatei ---------- */

const utc = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const maskiere = s => s.replace(/[\\;,]/g, c => `\\${c}`).replace(/\n/g, '\\n');
// Zeilen dürfen höchstens 75 Byte lang sein, die Fortsetzung beginnt mit einem Leerzeichen.
function falte(zeile) {
  const teile = ['']; let n = 0;
  for (const z of zeile) {
    const l = new TextEncoder().encode(z).length;
    if (n + l > 74) { teile.push(' '); n = 1; }
    teile[teile.length - 1] += z; n += l;
  }
  return teile.join('\r\n');
}
export function kalenderdatei(termine, erinnerung, jetzt = new Date()) {
  const zeilen = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Turnstunde//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const t of termine) {
    // Dieselbe Kennung bei jedem Anlegen: So kann der Kalender Doppeltes erkennen.
    zeilen.push('BEGIN:VEVENT', `UID:kraft-${tagSchluessel(t.start)}@turnstunde`, `DTSTAMP:${utc(jetzt)}`, `DTSTART:${utc(t.start)}`,
      `DTEND:${utc(new Date(+t.start + t.minuten * 60000))}`, `SUMMARY:${TITEL}`, `DESCRIPTION:${maskiere(TEXT)}`);
    if (erinnerung !== null) zeilen.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${TITEL}`, `TRIGGER:-PT${erinnerung}M`, 'END:VALARM');
    zeilen.push('END:VEVENT');
  }
  zeilen.push('END:VCALENDAR');
  return `${zeilen.map(falte).join('\r\n')}\r\n`;
}

export const zeile = t => {
  const uhr = d => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return { tag: t.start.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }), titel: TITEL,
    zeit: `${uhr(t.start)} bis ${uhr(new Date(+t.start + t.minuten * 60000))}` };
};
export const liste = termine => `<ul class="termine">${termine.map(t => { const z = zeile(t); return `<li><b>${z.tag}</b><span>${z.titel}</span><span>${z.zeit}</span></li>`; }).join('')}</ul>`;
