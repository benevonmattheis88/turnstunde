// Alle Übungen mit ihren Stufen. Jede Stufe ist etwas schwerer als die davor.
// takt: Abschnitte einer Wiederholung. pegel sagt, wo das Gewicht (oder der Körper) am Ende steht: 1 oben, 0 unten.
// film: Nummer des Films, wenn sich mehrere Stufen einen teilen. Sonst hat jede Stufe ihren eigenen.
// Steht im Gerät ein Gewicht in kg, geht die Stufe nur mit Hanteln oder Rucksack.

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
      { name: 'Füße erhöht, langsam', geraet: 'Matte und stabiler Stuhl', min: 6, max: 12, takt: druck(4, 1, 1) },
      { name: 'mit Rucksack, 10 kg', geraet: 'Matte und Rucksack mit 10 kg', min: 6, max: 15, takt: druck(2, 0, 1) },
      { name: 'mit Rucksack, 16 kg', geraet: 'Matte und Rucksack mit 16 kg', min: 6, max: 15, takt: druck(2, 0, 1), film: 7 },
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
      { name: 'ein Arm, abgestützt', geraet: '5 kg und stabiler Stuhl', seiten: 2, min: 10, max: 15, takt: zug(1, 1, 3) },
      { name: 'ein Arm, langsam', geraet: '5 kg und stabiler Stuhl', seiten: 2, min: 8, max: 12, takt: zug(1, 2, 4) },
      { name: 'ein Arm mit Rucksack, 8 kg', geraet: 'Rucksack mit 8 kg und stabiler Stuhl', seiten: 2, min: 8, max: 15, takt: zug(1, 1, 2), film: 4 },
      { name: 'ein Arm mit Rucksack, 10 kg', geraet: 'Rucksack mit 10 kg und stabiler Stuhl', seiten: 2, min: 8, max: 15, takt: zug(1, 1, 2) },
      { name: 'ein Arm mit Rucksack, 13 kg', geraet: 'Rucksack mit 13 kg und stabiler Stuhl', seiten: 2, min: 8, max: 15, takt: zug(1, 1, 2), film: 4 },
      { name: 'ein Arm mit Rucksack, 16 kg', geraet: 'Rucksack mit 16 kg und stabiler Stuhl', seiten: 2, min: 8, max: 15, takt: zug(1, 1, 2), film: 4 },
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
      { name: 'mit 5 kg, lange halten', geraet: '2 × 5 kg', min: 6, max: 12, takt: zug(1, 3, 3) },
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
      { name: 'mit Rucksack, 13 kg', geraet: 'Rucksack mit 13 kg', min: 10, max: 15, takt: zug(1, 2, 3) },
      { name: 'mit Rucksack, 16 kg', geraet: 'Rucksack mit 16 kg', min: 10, max: 15, takt: zug(1, 2, 3), film: 3 },
      { name: 'mit Rucksack, 19 kg', geraet: 'Rucksack mit 19 kg', min: 10, max: 15, takt: zug(1, 2, 3), film: 3 },
      { name: 'mit Rucksack, 19 kg, lange halten', geraet: 'Rucksack mit 19 kg', min: 8, max: 12, takt: zug(1, 4, 3) },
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
      { name: 'mit 5 kg, langsam', geraet: '2 × 5 kg', min: 6, max: 12, takt: zug(2, 1, 4) },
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
      { name: 'mit 2 kg, langsam', geraet: '2 kg und Matte', seiten: 2, min: 8, max: 12, takt: zug(1, 1, 4) },
      { name: 'mit 2 kg, lange halten', geraet: '2 kg und Matte', seiten: 2, min: 6, max: 10, takt: zug(1, 3, 4) },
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
      { name: 'mit Rucksack, 13 kg', geraet: 'Rucksack mit 13 kg', min: 6, max: 15, takt: zug(1, 0, 2) },
      { name: 'mit Rucksack, 16 kg', geraet: 'Rucksack mit 16 kg', min: 6, max: 15, takt: zug(1, 0, 2), film: 3 },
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
      { name: 'auf den Füßen, langsam', geraet: 'Matte', min: 5, max: 12, takt: druck(4, 1, 1) },
      { name: 'mit Rucksack, 10 kg', geraet: 'Matte und Rucksack mit 10 kg', min: 5, max: 15, takt: druck(2, 0, 1) },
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
      { name: 'mit Rucksack, 8 kg', geraet: 'Matte und Rucksack mit 8 kg', min: 20, max: 60 },
      { name: 'mit Rucksack, 13 kg', geraet: 'Matte und Rucksack mit 13 kg', min: 20, max: 60, film: 3 },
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
      { name: 'Arm und Gegenbein, langsam', geraet: 'Matte', min: 8, max: 12, takt: druck(3, 2, 2) },
      { name: 'mit 2 kg in den Händen', geraet: '2 × 2 kg und Matte', min: 8, max: 12, takt: druck(3, 2, 2) },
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

  /* Für Tage ohne Hanteln. Sie brauchen nur Boden, Wand oder Stuhl und haben eigene Stufen. */
  ellbogendruck: {
    name: 'Ellbogendrücken', gruppe: 'ruecken', muskeln: 'Oberer Rücken, hintere Schulter', start: 0, ohne: true,
    schritte: [
      'Auf den Rücken legen, die Oberarme liegen neben dem Körper, die Fäuste zeigen nach oben.',
      'Ellbogen in den Boden drücken, bis sich Schultern und oberer Rücken heben.',
      'Schulterblätter zusammenziehen, dann langsam ablegen.',
    ],
    achte: 'Das Kinn leicht einziehen. Die Kraft kommt aus den Ellbogen, nicht aus dem Kopf.',
    stufen: [
      { name: 'Füße aufgestellt', geraet: 'Matte', min: 8, max: 15, takt: zug(1, 1, 2) },
      { name: 'Füße aufgestellt, lange halten', geraet: 'Matte', min: 8, max: 12, takt: zug(1, 3, 3) },
      { name: 'ganzer Körper gestreckt', geraet: 'Matte', min: 6, max: 15, takt: zug(1, 1, 2) },
      { name: 'ganzer Körper gestreckt, lange halten', geraet: 'Matte', min: 6, max: 12, takt: zug(1, 3, 3) },
    ],
  },
  kobra: {
    name: 'Brustheben in Bauchlage', gruppe: 'ruecken', muskeln: 'Zwischen und unter den Schulterblättern, Rückenstrecker', start: 0, ohne: true,
    schritte: [
      'Auf den Bauch legen, die Stirn knapp über dem Boden, die Arme neben dem Körper.',
      'Brust und Hände ein paar Zentimeter heben, die Schulterblätter nach hinten und unten ziehen.',
      'Kurz halten und langsam ablegen.',
    ],
    achte: 'Der Blick bleibt auf dem Boden. Zwickt der untere Rücken, weniger hoch heben.',
    stufen: [
      { name: 'Arme am Körper', geraet: 'Matte', min: 8, max: 15, takt: zug(1, 1, 2) },
      { name: 'Arme am Körper, lange halten', geraet: 'Matte', min: 8, max: 12, takt: zug(1, 4, 2) },
      { name: 'Ellbogen auf Schulterhöhe', geraet: 'Matte', min: 8, max: 12, takt: zug(1, 3, 2) },
    ],
  },
  armheben: {
    name: 'Arme heben in Bauchlage', gruppe: 'schulter', muskeln: 'Hintere Schulter, zwischen den Schulterblättern', start: 0, ohne: true,
    schritte: [
      'Auf den Bauch legen, die Stirn liegt auf einem Handtuch, die Arme zur Seite.',
      'Beide Arme heben, die Daumen zeigen zur Decke.',
      'Kurz halten und langsam senken, ohne ganz abzulegen.',
    ],
    achte: 'Aus den Schulterblättern heben. Die Schultern bleiben weg von den Ohren.',
    stufen: [
      { name: 'Ellbogen gebeugt', geraet: 'Matte', min: 10, max: 15, takt: zug(1, 1, 2) },
      { name: 'Arme gestreckt', geraet: 'Matte', min: 10, max: 15, takt: zug(1, 1, 2) },
      { name: 'Arme gestreckt, lange halten', geraet: 'Matte', min: 8, max: 12, takt: zug(1, 4, 3) },
    ],
  },
  wanddruck: {
    name: 'Handrücken gegen die Wand', gruppe: 'schulter', muskeln: 'Tiefe Schultermuskeln, die das Gelenk führen', start: 0, zeit: true, ohne: true,
    schritte: [
      'Seitlich neben eine Wand stellen, den Ellbogen am Körper, im rechten Winkel.',
      'Den Handrücken nach außen gegen die Wand drücken, ohne dass sich der Arm bewegt.',
      'Druck halten und ruhig weiteratmen, dann die andere Seite.',
    ],
    achte: 'Nur so fest, dass nichts wehtut. Die Schulter bleibt unten.',
    stufen: [
      { name: 'mit halber Kraft', geraet: 'Wand', seiten: 2, min: 15, max: 30 },
      { name: 'mit viel Kraft', geraet: 'Wand', seiten: 2, min: 15, max: 40, film: 0 },
    ],
  },
  ausfallschritt: {
    name: 'Kniebeuge im Ausfallschritt', gruppe: 'beine', muskeln: 'Oberschenkel, Po', start: 0, ohne: true,
    schritte: [
      'Einen großen Schritt nach vorn stellen, der Oberkörper bleibt aufrecht.',
      'Das hintere Knie langsam Richtung Boden senken.',
      'Über den ganzen vorderen Fuß hochdrücken.',
    ],
    achte: 'Das vordere Knie zeigt in Richtung der Zehen. Wackelt es, eine Hand an die Wand legen.',
    stufen: [
      { name: 'beide Füße am Boden', geraet: 'kein Gerät', seiten: 2, min: 8, max: 15, takt: druck(2, 0, 1) },
      { name: 'beide Füße am Boden, langsam', geraet: 'kein Gerät', seiten: 2, min: 6, max: 12, takt: druck(4, 1, 1) },
      { name: 'hinterer Fuß erhöht', geraet: 'stabiler Stuhl', seiten: 2, min: 6, max: 15, takt: druck(3, 0, 1) },
    ],
  },
  bruecke: {
    name: 'Beckenheben', gruppe: 'beine', muskeln: 'Po, hintere Oberschenkel', start: 0, ohne: true,
    schritte: [
      'Auf den Rücken legen, die Füße hüftbreit nah am Po aufstellen.',
      'Po anspannen und das Becken heben, bis Knie, Hüfte und Schultern eine Linie bilden.',
      'Langsam Wirbel für Wirbel ablegen.',
    ],
    achte: 'Der Nacken bleibt locker, das Gewicht liegt auf den Schultern.',
    stufen: [
      { name: 'beide Füße am Boden', geraet: 'Matte', min: 10, max: 20, takt: zug(1, 1, 2) },
      { name: 'beide Füße am Boden, lange halten', geraet: 'Matte', min: 8, max: 15, takt: zug(1, 4, 2) },
      { name: 'auf einem Bein', geraet: 'Matte', seiten: 2, min: 6, max: 15, takt: zug(1, 1, 2) },
    ],
  },
};

// Was an Tagen ohne Hanteln für eine Übung einspringt, wenn ihre jetzige Stufe Gewicht braucht.
// Fehlt eine Übung hier, nimmt der Plan ihre schwerste Stufe ohne Gewicht.
export const OHNE_HANTELN = {
  rudern: 'ellbogendruck', reverseflys: 'armheben', schulterheben: 'kobra', schraegheben: 'armheben', aussenrotation: 'wanddruck',
  schulterdruecken: 'engliegestuetz', curls: 'engliegestuetz', kniebeuge: 'ausfallschritt', kreuzheben: 'bruecke',
};
export const brauchtGewicht = stufe => /\d kg/.test(stufe.geraet);
// Gewicht im Rucksack in kg oder null. Es gibt nur 8, 10, 13, 16 und 19 kg, damit man selten umpacken muss.
export const rucksack = stufe => Number(/Rucksack mit (\d+) kg/.exec(stufe.geraet)?.[1]) || null;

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
  ellbogendruck: ['kobra', 'armheben'], kobra: ['armheben', 'ellbogendruck'], armheben: ['kobra', 'ellbogendruck'], wanddruck: ['armheben'],
  ausfallschritt: ['bruecke'], bruecke: ['ausfallschritt'],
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
