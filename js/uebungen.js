// Alle Übungen mit ihren Stufen. Jede Stufe ist etwas schwerer als die davor.
// takt: Abschnitte einer Wiederholung. pegel sagt, wo das Gewicht (oder der Körper) am Ende steht: 1 oben, 0 unten.

const zug = (hoch, halten, ab) => [
  { name: 'Hoch', s: hoch, pegel: 1 },
  ...(halten ? [{ name: 'Halten', s: halten, pegel: 1 }] : []),
  { name: 'Langsam ab', s: ab, pegel: 0 },
];
const druck = (ab, halten, hoch) => [
  { name: 'Langsam ab', s: ab, pegel: 0 },
  ...(halten ? [{ name: 'Halten', s: halten, pegel: 0 }] : []),
  { name: 'Hoch', s: hoch, pegel: 1 },
];

export const UEBUNGEN = {
  liegestuetz: {
    name: 'Liegestütz', gruppe: 'brust', muskeln: 'Brust, vordere Schulter, Trizeps', start: 1,
    schritte: [
      'Hände etwas weiter als schulterbreit, Körper von Kopf bis Ferse gerade.',
      'Ellbogen schräg nach hinten führen, nicht zur Seite. Das schont die Schulter.',
      'Bis kurz vor den Boden senken und kräftig hochdrücken.',
    ],
    achte: 'Die Schultern bleiben weg von den Ohren, der Blick geht zum Boden.',
    stufen: [
      { name: 'an der Wand', geraet: 'Wand', min: 10, max: 15, takt: druck(2, 0, 1) },
      { name: 'Hände erhöht', geraet: 'stabile Tischkante oder Sofalehne', min: 8, max: 15, takt: druck(2, 0, 1) },
      { name: 'auf den Knien', geraet: 'Matte', min: 8, max: 15, takt: druck(2, 0, 1) },
      { name: 'auf den Füßen', geraet: 'Matte', min: 6, max: 15, takt: druck(2, 0, 1) },
      { name: 'auf den Füßen, langsam', geraet: 'Matte', min: 6, max: 12, takt: druck(4, 1, 1) },
      { name: 'Füße erhöht', geraet: 'Matte und stabiler Stuhl', min: 6, max: 15, takt: druck(3, 0, 1) },
    ],
  },
  rudern: {
    name: 'Rudern', gruppe: 'ruecken', muskeln: 'Oberer Rücken, hintere Schulter, Bizeps', start: 0,
    schritte: [
      'Hüfte nach hinten schieben und den Oberkörper mit geradem Rücken vorbeugen.',
      'Ellbogen eng am Körper nach hinten ziehen, bis die Hantel an der Hüfte ist.',
      'Oben kurz die Schulterblätter zusammenziehen, dann langsam ablassen.',
    ],
    achte: 'Der Nacken bleibt lang, der Blick geht schräg vor dir auf den Boden.',
    stufen: [
      { name: 'beide Arme', geraet: '2 × 5 kg', min: 10, max: 15, takt: zug(1, 1, 2) },
      { name: 'ein Arm, abgestützt', geraet: '5 kg und Stuhl', seiten: 2, min: 10, max: 15, takt: zug(1, 1, 3) },
      { name: 'ein Arm, langsam', geraet: '5 kg und Stuhl', seiten: 2, min: 10, max: 15, takt: zug(1, 2, 4) },
      { name: 'mit Rucksack', geraet: 'Rucksack mit Büchern, etwa 10 kg', min: 8, max: 15, takt: zug(1, 1, 3) },
    ],
  },
  reverseflys: {
    name: 'Reverse Flys', gruppe: 'schulter', muskeln: 'Hintere Schulter, zwischen den Schulterblättern', start: 0,
    schritte: [
      'Oberkörper mit geradem Rücken vorbeugen, Arme hängen leicht gebeugt.',
      'Arme zur Seite heben, bis sie auf Schulterhöhe sind.',
      'Kurz halten und langsam senken.',
    ],
    achte: 'Aus den Schulterblättern ziehen, nicht mit Schwung und nicht aus dem Nacken.',
    stufen: [
      { name: 'ohne Gewicht', geraet: 'kein Gerät', min: 10, max: 15, takt: zug(1, 1, 2) },
      { name: 'mit 2 kg', geraet: '2 × 2 kg', min: 8, max: 15, takt: zug(1, 1, 2) },
      { name: 'mit 2 kg, lange halten', geraet: '2 × 2 kg', min: 8, max: 15, takt: zug(1, 3, 3) },
      { name: 'mit 5 kg', geraet: '2 × 5 kg', min: 6, max: 12, takt: zug(1, 1, 3) },
    ],
  },
  schulterheben: {
    name: 'Schulterheben', gruppe: 'schulter', muskeln: 'Oberer Nackenmuskel (Trapez)', start: 0,
    schritte: [
      'Aufrecht stehen, Arme hängen seitlich.',
      'Schultern gerade nach oben ziehen, Richtung Ohren.',
      'Kurz halten, dann ganz langsam sinken lassen.',
    ],
    achte: 'Die Schultern nicht kreisen, der Kopf bleibt gerade.',
    stufen: [
      { name: 'mit 2 kg', geraet: '2 × 2 kg', min: 10, max: 15, takt: zug(1, 1, 2) },
      { name: 'mit 5 kg', geraet: '2 × 5 kg', min: 10, max: 15, takt: zug(1, 1, 2) },
      { name: 'mit 5 kg, lange halten', geraet: '2 × 5 kg', min: 10, max: 15, takt: zug(1, 3, 3) },
      { name: 'mit Rucksack in beiden Händen', geraet: 'Rucksack, etwa 12 kg', min: 10, max: 15, takt: zug(1, 2, 3) },
    ],
  },
  schraegheben: {
    name: 'Schräges Seitheben', gruppe: 'schulter', muskeln: 'Seitliche Schulter', start: 0,
    schritte: [
      'Aufrecht stehen, Daumen zeigen nach oben.',
      'Arme schräg nach vorn zur Seite heben, höchstens bis Schulterhöhe.',
      'Langsam senken.',
    ],
    achte: 'Nur so hoch, wie es sich gut anfühlt. Schultern unten lassen.',
    stufen: [
      { name: 'ohne Gewicht', geraet: 'kein Gerät', min: 10, max: 15, takt: zug(2, 0, 2) },
      { name: 'mit 2 kg', geraet: '2 × 2 kg', min: 8, max: 15, takt: zug(2, 0, 2) },
      { name: 'mit 2 kg, langsam', geraet: '2 × 2 kg', min: 8, max: 15, takt: zug(2, 1, 4) },
      { name: 'mit 5 kg', geraet: '2 × 5 kg', min: 6, max: 12, takt: zug(2, 0, 3) },
    ],
  },
  aussenrotation: {
    name: 'Außenrotation', gruppe: 'schulter', muskeln: 'Tiefe Schultermuskeln, die das Gelenk führen', start: 0,
    schritte: [
      'Auf die Seite legen, oberer Ellbogen am Körper, rechter Winkel.',
      'Unterarm nach oben drehen, der Ellbogen bleibt am Körper.',
      'Langsam zurück.',
    ],
    achte: 'Ein gerolltes Handtuch unter dem Ellbogen macht es angenehmer.',
    stufen: [
      { name: 'ohne Gewicht', geraet: 'Matte', seiten: 2, min: 10, max: 15, takt: zug(1, 0, 2) },
      { name: 'mit 2 kg', geraet: '2 kg und Matte', seiten: 2, min: 8, max: 15, takt: zug(1, 0, 2) },
      { name: 'mit 2 kg, langsam', geraet: '2 kg und Matte', seiten: 2, min: 8, max: 15, takt: zug(1, 1, 4) },
    ],
  },
  schulterdruecken: {
    name: 'Schulterdrücken', gruppe: 'schulter', muskeln: 'Vordere und seitliche Schulter, Trizeps', start: 0,
    schritte: [
      'Aufrecht stehen, Hanteln auf Schulterhöhe.',
      'Gerade nach oben drücken, ohne ins Hohlkreuz zu gehen.',
      'Langsam auf Schulterhöhe senken.',
    ],
    achte: 'Bauch und Po anspannen.',
    stufen: [
      { name: 'mit 2 kg', geraet: '2 × 2 kg', min: 10, max: 15, takt: zug(1, 0, 2) },
      { name: 'mit 5 kg', geraet: '2 × 5 kg', min: 6, max: 12, takt: zug(1, 0, 2) },
      { name: 'mit 5 kg, langsam', geraet: '2 × 5 kg', min: 6, max: 12, takt: zug(1, 1, 4) },
    ],
  },
  curls: {
    name: 'Bizeps-Curls', gruppe: 'arme', muskeln: 'Bizeps', start: 1,
    schritte: [
      'Aufrecht stehen, Ellbogen nah am Körper.',
      'Hanteln zur Schulter beugen, die Oberarme bleiben ruhig.',
      'Langsam ablassen, bis die Arme fast gestreckt sind.',
    ],
    achte: 'Kein Schwung aus dem Rücken.',
    stufen: [
      { name: 'mit 2 kg', geraet: '2 × 2 kg', min: 10, max: 15, takt: zug(1, 0, 2) },
      { name: 'mit 5 kg', geraet: '2 × 5 kg', min: 6, max: 15, takt: zug(1, 0, 2) },
      { name: 'mit 5 kg, langsam', geraet: '2 × 5 kg', min: 6, max: 15, takt: zug(1, 1, 4) },
    ],
  },
  engliegestuetz: {
    name: 'Enge Liegestütze', gruppe: 'arme', muskeln: 'Trizeps, Brust', start: 0,
    schritte: [
      'Hände genau unter die Schultern, Körper von Kopf bis Ferse gerade.',
      'Langsam senken, die Ellbogen streifen dabei am Körper entlang.',
      'Kräftig hochdrücken.',
    ],
    achte: 'Drückt es in Handgelenk oder Ellbogen, die Hände etwas weiter auseinander setzen.',
    stufen: [
      { name: 'Hände erhöht', geraet: 'stabile Tischkante oder Sofalehne', min: 8, max: 15, takt: druck(2, 0, 1) },
      { name: 'auf den Knien', geraet: 'Matte', min: 6, max: 15, takt: druck(2, 0, 1) },
      { name: 'auf den Füßen', geraet: 'Matte', min: 5, max: 15, takt: druck(2, 0, 1) },
    ],
  },
  plank: {
    name: 'Plank', gruppe: 'rumpf', muskeln: 'Bauch, unterer Rücken', start: 0, zeit: true,
    schritte: [
      'Unterarme auf den Boden, Ellbogen unter den Schultern.',
      'Bauch und Po anspannen, Körper wie ein Brett.',
      'Ruhig weiteratmen.',
    ],
    achte: 'Der Kopf bleibt in Verlängerung des Rückens, die Hüfte hängt nicht durch.',
    stufen: [
      { name: 'auf den Knien', geraet: 'Matte', min: 20, max: 45 },
      { name: 'auf den Füßen', geraet: 'Matte', min: 20, max: 60 },
      { name: 'ein Fuß angehoben', geraet: 'Matte', min: 20, max: 60 },
    ],
  },
  seitstuetz: {
    name: 'Seitstütz', gruppe: 'rumpf', muskeln: 'Seitlicher Bauch', start: 0, zeit: true,
    schritte: [
      'Auf die Seite legen, Ellbogen genau unter die Schulter.',
      'Hüfte heben, bis der Körper eine gerade Linie bildet.',
      'Halten und ruhig weiteratmen, dann die andere Seite.',
    ],
    achte: 'Schieb die untere Schulter weg vom Ohr. Drückt es dort, lass die Übung aus.',
    stufen: [
      { name: 'auf den Knien', geraet: 'Matte', seiten: 2, min: 15, max: 40 },
      { name: 'auf den Füßen', geraet: 'Matte', seiten: 2, min: 15, max: 45 },
      { name: 'oberes Bein angehoben', geraet: 'Matte', seiten: 2, min: 10, max: 30 },
    ],
  },
  kaefer: {
    name: 'Käfer', gruppe: 'rumpf', muskeln: 'Bauch, ohne den Nacken zu belasten', start: 0,
    schritte: [
      'Auf den Rücken legen, Knie über der Hüfte im rechten Winkel, Arme nach oben.',
      'Unteren Rücken in den Boden drücken und dort lassen.',
      'Abwechselnd ein Bein langsam strecken und zurückholen.',
    ],
    achte: 'Der Kopf liegt ab. Hebt sich der untere Rücken, das Bein höher lassen.',
    stufen: [
      { name: 'nur Beine', geraet: 'Matte', min: 10, max: 16, takt: druck(2, 0, 1) },
      { name: 'Arm und Gegenbein', geraet: 'Matte', min: 10, max: 16, takt: druck(2, 0, 1) },
      { name: 'Arm und Gegenbein, langsam', geraet: 'Matte', min: 10, max: 16, takt: druck(3, 2, 2) },
    ],
  },
  situps: {
    name: 'Sit-ups', gruppe: 'rumpf', muskeln: 'Bauch', start: 0,
    schritte: [
      'Auf den Rücken legen, Füße aufstellen, Hände auf der Brust.',
      'Oberkörper Wirbel für Wirbel aufrollen.',
      'Langsam abrollen.',
    ],
    achte: 'Nie am Kopf ziehen.',
    stufen: [
      { name: 'Crunches', geraet: 'Matte', min: 10, max: 20, takt: zug(1, 1, 2) },
      { name: 'ganz hoch', geraet: 'Matte', min: 8, max: 20, takt: zug(2, 0, 2) },
      { name: 'mit Hantel vor der Brust', geraet: '5 kg und Matte', min: 8, max: 15, takt: zug(2, 0, 3) },
    ],
  },
  kniebeuge: {
    name: 'Kniebeuge', gruppe: 'beine', muskeln: 'Oberschenkel, Po', start: 0,
    schritte: [
      'Füße schulterbreit, Zehen leicht nach außen.',
      'Hüfte nach hinten und unten schieben, als wäre dort ein Stuhl.',
      'Über den ganzen Fuß hochdrücken.',
    ],
    achte: 'Die Knie zeigen in Richtung der Zehen.',
    stufen: [
      { name: 'ohne Gewicht', geraet: 'kein Gerät', min: 10, max: 20, takt: druck(2, 0, 1) },
      { name: 'mit 5 kg', geraet: '2 × 5 kg', min: 8, max: 15, takt: druck(2, 0, 1) },
      { name: 'mit 5 kg, langsam', geraet: '2 × 5 kg', min: 8, max: 15, takt: druck(4, 1, 1) },
      { name: 'hinterer Fuß erhöht', geraet: '2 × 5 kg und stabiler Stuhl', seiten: 2, min: 6, max: 12, takt: druck(3, 0, 1) },
    ],
  },
  kreuzheben: {
    name: 'Kreuzheben', gruppe: 'beine', muskeln: 'Hintere Oberschenkel, Po, Rücken', start: 0,
    schritte: [
      'Hüftbreit stehen, Knie leicht gebeugt, Hanteln vor den Oberschenkeln.',
      'Hüfte weit nach hinten schieben, Hanteln nah am Bein nach unten.',
      'Po anspannen und aufrichten.',
    ],
    achte: 'Der Rücken bleibt gerade, die Bewegung kommt aus der Hüfte.',
    stufen: [
      { name: 'mit 5 kg', geraet: '2 × 5 kg', min: 8, max: 15, takt: druck(2, 0, 1) },
      { name: 'mit 5 kg, langsam', geraet: '2 × 5 kg', min: 8, max: 15, takt: druck(4, 1, 1) },
      { name: 'auf einem Bein', geraet: '2 × 5 kg', seiten: 2, min: 6, max: 12, takt: druck(3, 0, 1) },
    ],
  },
};

export const AUFWAERMEN = [
  { name: 'Auf der Stelle gehen', text: 'Knie locker heben, Arme mitschwingen.' },
  { name: 'Schultern kreisen', text: 'Groß und langsam nach hinten.' },
  { name: 'Katze und Kuh', text: 'Auf allen vieren den Rücken rund und wieder lang machen.' },
  { name: 'Schulterblätter zusammenziehen', text: 'Arme hängen lassen, zwei Sekunden halten, lösen.' },
  { name: 'Kopf sanft neigen', text: 'Ohr Richtung Schulter, ohne zu ziehen, dann die andere Seite.' },
  { name: 'Liegestütz an der Wand', text: 'Ganz leicht, nur zum Warmwerden.' },
];

// Was dieselben Muskeln fordert. Reihenfolge: das Ähnlichste zuerst.
export const ERSATZ = {
  liegestuetz: ['engliegestuetz'], engliegestuetz: ['liegestuetz'],
  rudern: ['reverseflys'], reverseflys: ['rudern', 'aussenrotation'], aussenrotation: ['reverseflys'],
  schulterheben: ['schraegheben'], schraegheben: ['schulterheben', 'schulterdruecken'], schulterdruecken: ['schraegheben'],
  curls: ['rudern'],
  plank: ['kaefer', 'seitstuetz', 'situps'], seitstuetz: ['plank', 'kaefer', 'situps'], kaefer: ['plank', 'seitstuetz', 'situps'], situps: ['kaefer', 'plank', 'seitstuetz'],
  kniebeuge: ['kreuzheben'], kreuzheben: ['kniebeuge'],
};

// Drei Minuten für zwischendurch, im Sitzen oder Stehen, ohne Gerät.
export const NACKENPAUSE = [
  { name: 'Schultern kreisen', text: 'Groß und langsam nach hinten.' },
  { name: 'Über die Schulter schauen', text: 'Kopf langsam nach links drehen, dann nach rechts. Nur so weit, wie es angenehm ist.' },
  { name: 'Schulterblätter zusammenziehen', text: 'Arme hängen lassen, zwei Sekunden halten, lösen.' },
  { name: 'Kopf sanft neigen', text: 'Ohr Richtung Schulter, ohne zu ziehen, dann die andere Seite.' },
  { name: 'Oberen Rücken rund machen', text: 'Hände vor der Brust falten und nach vorn schieben, dabei ruhig ausatmen.' },
  { name: 'Brust öffnen', text: 'Arme zur Seite, Handflächen nach vorn, tief einatmen und wieder sinken lassen.' },
].map(x => ({ art: 'aufwaermen', titel: 'Nackenpause', s: 30, ...x }));
