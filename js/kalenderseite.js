// Läuft in Safari: zeigt die Termine aus der Adresse und übergibt sie dem Kalender.
import { packeAus, kalenderdatei, liste } from './kalender.js';

const feld = document.getElementById('woche');
function zeige() {
  const d = packeAus(location.hash);
  if (!d) { feld.innerHTML = '<h1 class="gross">Keine Termine</h1><p>Öffne Turnstunde und tippe dort auf „Woche in den Kalender“.</p>'; return; }
  feld.innerHTML = `<h1 class="gross">Deine Woche</h1>${liste(d.termine)}
    <a class="knopf haupt" id="eintragen" download="turnstunde-woche.ics" target="_self">In den Kalender</a>
    <p>Tippe danach auf „Alle hinzufügen“ und wähle deinen Kalender. Dann gehst du zurück zu Turnstunde.</p>`;
  document.getElementById('eintragen').href = `data:text/calendar;charset=utf-8,${encodeURIComponent(kalenderdatei(d.termine, d.erinnerung))}`;
}
addEventListener('hashchange', zeige);
zeige();
