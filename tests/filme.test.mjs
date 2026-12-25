import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { UEBUNGEN } from '../js/uebungen.js';
import { filmListe, filmName } from '../js/html.js';
import { pruefe } from '../js/speicher.js';

const wurzel = new URL('../', import.meta.url);

test('Jede Stufe hat beide Darstellungen, und nichts liegt überflüssig herum', () => {
  const soll = filmListe(UEBUNGEN);
  for (const f of soll) assert.ok(statSync(new URL(f, wurzel)).size > 3000, f);
  const da = ['flach', 'raum'].flatMap(a => readdirSync(new URL(`medien/${a}`, wurzel)).filter(n => !n.startsWith('.')).map(n => `medien/${a}/${n}`));
  assert.deepEqual(da.sort(), [...soll].sort());
});

test('Der Offline-Speicher erkennt jeden Filmnamen', () => {
  const muster = /istFilm = url => \/(.+)\/\.test/.exec(readFileSync(new URL('sw.js', wurzel), 'utf8'))[1];
  for (const f of filmListe(UEBUNGEN)) assert.match(`/turnstunde/${f}`, new RegExp(muster));
});

// Länge steht im mvhd-Abschnitt: Zeiteinheit und Dauer.
const sekunden = f => { const b = readFileSync(new URL(f, wurzel)), i = b.indexOf('mvhd'); return b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16); };
test('Filme dauern genau einen Takt, beim Käfer zwei', () => {
  for (const [id, u] of Object.entries(UEBUNGEN)) u.stufen.forEach((s, i) => {
    const takt = s.takt ? s.takt.reduce((a, p) => a + p.s, 0) : 4;
    for (const a of ['flach', 'raum']) assert.ok(Math.abs(sekunden(`medien/${a}/${filmName(id, i)}.mp4`) - takt * (id === 'kaefer' ? 2 : 1)) < 0.05, `${a} ${filmName(id, i)}`);
  });
});

test('Gewählte Darstellung wird gemerkt, Unbekanntes verworfen', () => {
  assert.equal(pruefe({ einstellungen: { film: 'flach' } }).einstellungen.film, 'flach');
  assert.equal(pruefe({ einstellungen: { film: '../x' } }).einstellungen.film, 'raum');
  assert.equal(pruefe({}).einstellungen.film, 'raum');
});
