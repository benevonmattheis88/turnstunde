// Stimme, Signaltöne und Musik. Die Musik wird live berechnet, es gibt keine fremden Aufnahmen.

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const BPM = 98, SECHZEHNTEL = 60 / BPM / 4;
// Vier Takte: a-Moll, F, C, G. bass ist der Grundton, akkord liegt darüber.
const HARMONIE = [
  { bass: 45, akkord: [57, 60, 64, 67] },
  { bass: 41, akkord: [57, 60, 65, 69] },
  { bass: 48, akkord: [55, 60, 64, 67] },
  { bass: 43, akkord: [55, 59, 62, 69] },
];
const MELODIE = [69, 72, 74, 76, 79, 81];

export class Musik {
  constructor(ctx, ziel) {
    this.ctx = ctx;
    this.summe = new GainNode(ctx, { gain: 0 });
    this.filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 5200, Q: 0.3 });
    this.summe.connect(this.filter).connect(ziel);
    this.rausch = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const d = this.rausch.getChannelData(0);
    let z = 7;
    for (let i = 0; i < d.length; i++) { z = (z * 16807) % 2147483647; d[i] = z / 1073741823.5 - 1; }
    this.zufall = 11; this.schritt = 0; this.stimmung = 'arbeit'; this.pegel = 0;
  }
  wuerfel() { this.zufall = (this.zufall * 48271) % 2147483647; return this.zufall / 2147483647; }
  ton(typ, midi, t, dauer, laut, an = 0.01, ab = 0.2) {
    const o = new OscillatorNode(this.ctx, { type: typ, frequency: hz(midi) });
    const g = new GainNode(this.ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(laut, t + an);
    g.gain.setValueAtTime(laut, Math.max(t + an, t + dauer - ab));
    g.gain.linearRampToValueAtTime(0, t + dauer);
    o.connect(g).connect(this.summe); o.start(t); o.stop(t + dauer + 0.02);
  }
  trommel(t, laut) {
    const o = new OscillatorNode(this.ctx, { frequency: 120 });
    const g = new GainNode(this.ctx, { gain: laut });
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    o.connect(g).connect(this.summe); o.start(t); o.stop(t + 0.3);
  }
  zisch(t, laut, dauer = 0.05) {
    const q = new AudioBufferSourceNode(this.ctx, { buffer: this.rausch });
    const f = new BiquadFilterNode(this.ctx, { type: 'highpass', frequency: 6500 });
    const g = new GainNode(this.ctx, { gain: laut });
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.001, t + dauer);
    q.connect(f).connect(g).connect(this.summe); q.start(t); q.stop(t + dauer + 0.01);
  }
  spiele(n, t) {
    const s = n % 16, takt = Math.floor(n / 16), h = HARMONIE[takt % 4], voll = this.stimmung === 'arbeit';
    if (s === 0) {
      for (const m of h.akkord) this.ton('triangle', m, t, 16 * SECHZEHNTEL, 0.045, 0.5, 0.7);
      this.ton('sine', h.bass, t, 6 * SECHZEHNTEL, 0.2, 0.02, 0.2);
    }
    if (s === 6 || s === 10) this.ton('sine', h.bass + (s === 10 ? 7 : 0), t, 3 * SECHZEHNTEL, 0.13, 0.02, 0.15);
    if (voll && s % 4 === 0) this.trommel(t, 0.34);
    if (voll && s % 4 === 2) this.zisch(t, 0.06);
    if (voll && (s === 4 || s === 12)) this.zisch(t, 0.09, 0.13);
    if (s % 2 === 0 && this.wuerfel() < (voll ? 0.42 : 0.2)) {
      this.ton('triangle', MELODIE[Math.floor(this.wuerfel() * MELODIE.length)], t, 0.42, 0.06, 0.005, 0.36);
    }
  }
  start(pegel) {
    this.pegel = pegel;
    if (this.uhr) return;
    this.naechster = this.ctx.currentTime + 0.1;
    const plane = () => {
      if (this.naechster < this.ctx.currentTime) this.naechster = this.ctx.currentTime + 0.05;
      while (this.naechster < this.ctx.currentTime + 0.35) { this.spiele(this.schritt++, this.naechster); this.naechster += SECHZEHNTEL; }
    };
    plane(); this.uhr = setInterval(plane, 100);
    this.summe.gain.setTargetAtTime(pegel, this.ctx.currentTime, 0.6);
  }
  leiser(ja) { if (this.uhr) this.summe.gain.setTargetAtTime(ja ? this.pegel * 0.3 : this.pegel, this.ctx.currentTime, ja ? 0.06 : 0.4); }
  halt() { clearInterval(this.uhr); this.uhr = null; this.summe.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); }
}

export class Ton {
  constructor(einstellungen) { this.e = einstellungen; }
  // Muss direkt aus einem Fingertipp heraus laufen, sonst bleibt das iPhone stumm.
  entsperre() {
    try { if (navigator.audioSession) navigator.audioSession.type = this.e.musik === 'andere' ? 'transient' : 'playback'; } catch { /* ältere Geräte */ }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !this.ctx) {
      this.ctx = new AC();
      this.aus = new DynamicsCompressorNode(this.ctx, { threshold: -14, ratio: 5 });
      this.aus.connect(this.ctx.destination);
      this.musik = new Musik(this.ctx, this.aus);
    }
    this.ctx?.resume();
    if ('speechSynthesis' in window) {
      const waehle = () => {
        const de = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith('de'));
        this.stimme = de.find(v => /premium|enhanced|erweitert/i.test(v.name)) || de.find(v => /anna|helena|petra|markus/i.test(v.name)) || de[0];
      };
      waehle(); speechSynthesis.onvoiceschanged = waehle;
      if (this.e.stimme) this.sprich(' ');
    }
  }
  sprich(text, sofort = false) {
    if (!this.e.stimme || !('speechSynthesis' in window)) return;
    if (sofort) speechSynthesis.cancel();
    const s = new SpeechSynthesisUtterance(text);
    s.lang = 'de-DE'; if (this.stimme) s.voice = this.stimme;
    s.rate = 1.02;
    s.onstart = () => this.musik?.leiser(true);
    s.onend = s.onerror = () => { if (!speechSynthesis.pending) this.musik?.leiser(false); };
    speechSynthesis.speak(s);
  }
  still() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  signal(art) {
    if (!this.ctx) return;
    const [f, d, l] = { hoch: [660, 0.12, 0.16], ab: [392, 0.12, 0.13], halten: [523, 0.08, 0.1], tick: [880, 0.09, 0.2], ende: [1046, 0.4, 0.22] }[art];
    const t = this.ctx.currentTime;
    const o = new OscillatorNode(this.ctx, { frequency: f }), g = new GainNode(this.ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(l, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    o.connect(g).connect(this.aus); o.start(t); o.stop(t + d + 0.02);
  }
  musikAn(stimmung) { if (this.e.musik === 'eigene' && this.musik) { this.musik.stimmung = stimmung; this.musik.start(this.e.lautstaerke); } }
  musikAus() { this.musik?.halt(); }
  ende() { this.still(); this.musikAus(); const c = this.ctx; this.ctx = null; setTimeout(() => c?.close(), 900); }
}
