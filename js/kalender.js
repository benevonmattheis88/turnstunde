// Termine für eine Woche: Kraft und Laufen, als Kalenderdatei mit Erinnerung.
// Ohne Importe, damit auch kalender.html in Safari nur diese eine Datei braucht.

export const ARTEN = {
  kraft: { titel: 'Krafttraining', text: 'Turnstunde über das Symbol auf dem Home-Bildschirm öffnen und auf der Apple Watch das Krafttraining starten.' },
  lauf: { titel: 'Lauftraining', text: '' },
  lang: { titel: 'Langer Lauf', text: '' },
  zuegig: { titel: 'Zügiger Lauf', text: 'Wie viel davon im Zieltempo ist, steht in Turnstunde unter „Laufen“.', wie: 'lauf' },
};
const titel = t => `${ARTEN[t.art].titel}${t.km ? `, ${t.km.toLocaleString('de-DE')} km` : ''}`;
const zwei = n => String(n).padStart(2, '0');
export const tagSchluessel = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ausSchluessel = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t); };

// Sieben Tage ab heute, oder im Anschluss an die Woche, die schon im Kalender steht.
// kraftMinuten(tag) sagt, wie lang das Krafttraining an diesem Tag ist, 0 heißt Pause. Am Tag des Halbmarathons steht nichts anderes an.
// laeufe(tag) liefert die Läufe aus dem Laufplan als [{ art, km, minuten }], oder null, wenn es keinen Plan gibt.
export function woche(e, krafttage, jetzt = new Date(), bis = null, kraftMinuten = () => e.minuten, laeufe = () => null) {
  const fuer = ab => [...Array(7).keys()].flatMap(i => {
    const tag = plusTage(ab, i), w = (tag.getDay() + 6) % 7, kraft = krafttage.includes(w) ? kraftMinuten(tag) : 0;
    if (tagSchluessel(tag) === e.rennen) return [];
    const um = (art, zeit, minuten, km) => {
      const [h, m] = zeit.split(':').map(Number);
      return { art, start: new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), h, m), minuten, ...(km && { km }) };
    };
    const plan = laeufe(tag);
    return [
      ...(plan ? plan.map(l => um(l.art, l.art === 'lang' ? e.langZeit : e.laufZeit, l.minuten, l.km)) : e.langerLauf === w ? [um('lang', e.langZeit, e.langMinuten)] : e.lauftage.includes(w) ? [um('lauf', e.laufZeit, e.laufMinuten)] : []),
      ...(kraft ? [um('kraft', e.kraftZeit, kraft)] : []),
    ];
  }).filter(t => t.start > jetzt).sort((a, b) => a.start - b.start);
  const heute = plusTage(jetzt, 0);
  let ab = bis && ausSchluessel(bis) >= heute ? plusTage(ausSchluessel(bis), 1) : heute;
  let termine = fuer(ab);
  // Ist heute nichts mehr dran, beginnt die Woche morgen. So sind es immer sieben volle Tage.
  if (+ab === +heute && !termine.some(t => tagSchluessel(t.start) === tagSchluessel(heute))) { ab = plusTage(heute, 1); termine = fuer(ab); }
  return { ab: tagSchluessel(ab), bis: tagSchluessel(plusTage(ab, 6)), termine };
}

export const ueberschneidungen = termine => termine.slice(1).filter((t, i) => t.start < +termine[i].start + termine[i].minuten * 60000);

/* ---------- Übergabe an Safari ---------- */

// Steht hinter dem # der Adresse und verlässt damit das Gerät nicht.
export const packe = (termine, erinnerung) =>
  ['v1', erinnerung ?? 'ohne', ...termine.map(t => `${t.art}.${tagSchluessel(t.start).replaceAll('-', '')}${zwei(t.start.getHours())}${zwei(t.start.getMinutes())}.${t.minuten}${t.km ? `.${Math.round(t.km * 10)}` : ''}`)].join('_');

export function packeAus(text) {
  const [version, erinnerung, ...rest] = String(text).replace(/^#/, '').split('_');
  if (version !== 'v1' || !/^(ohne|\d{1,3})$/.test(erinnerung) || !rest.length || rest.length > 21) return null;
  const termine = rest.map(r => {
    const m = /^(kraft|lauf|lang|zuegig)\.(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)\.(\d{1,3})(?:\.(\d{1,3}))?$/.exec(r);
    if (!m) return null;
    const [j, mo, t, h, mi, minuten] = m.slice(2, 8).map(Number), km = Number(m[8] ?? 0) / 10, start = new Date(j, mo - 1, t, h, mi);
    return start.getMonth() === mo - 1 && start.getDate() === t && h < 24 && mi < 60 && minuten > 0 ? { art: m[1], start, minuten, ...(km && { km }) } : null;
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
    const a = ARTEN[t.art];
    // Dieselbe Kennung bei jedem Anlegen: So kann der Kalender Doppeltes erkennen.
    zeilen.push('BEGIN:VEVENT', `UID:${a.wie ?? t.art}-${tagSchluessel(t.start)}@turnstunde`, `DTSTAMP:${utc(jetzt)}`, `DTSTART:${utc(t.start)}`,
      `DTEND:${utc(new Date(+t.start + t.minuten * 60000))}`, `SUMMARY:${maskiere(titel(t))}`);
    if (a.text) zeilen.push(`DESCRIPTION:${maskiere(a.text)}`);
    if (erinnerung !== null) zeilen.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${maskiere(titel(t))}`, `TRIGGER:-PT${erinnerung}M`, 'END:VALARM');
    zeilen.push('END:VEVENT');
  }
  zeilen.push('END:VCALENDAR');
  return `${zeilen.map(falte).join('\r\n')}\r\n`;
}

export const zeile = t => {
  const uhr = d => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return { tag: t.start.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }), titel: titel(t),
    zeit: `${uhr(t.start)} bis ${uhr(new Date(+t.start + t.minuten * 60000))}` };
};
export const liste = termine => `<ul class="termine">${termine.map(t => { const z = zeile(t); return `<li><b>${z.tag}</b><span>${z.titel}</span><span>${z.zeit}</span></li>`; }).join('')}</ul>`;
