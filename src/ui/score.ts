/**
 * The atlas's score: an original piece in the language of dark medieval-fantasy scoring,
 * generated live with the Web Audio API. There is no audio file and nothing borrowed: every
 * figure below is written for this site.
 *
 * - Cellos play a slow three-four ostinato through a minor-key chord progression.
 * - A bowed voice sings a lament over it in four-bar phrases; a harp answers.
 * - A distant choir ("aah") holds the chord underneath.
 * - War drums mark the downbeats in some chapters and gather while the camera flies.
 * - Each chapter has its own key, mode, progression and tempo; changes land on a barline.
 *
 * Notes are scheduled ahead by `scheduleUntil`, so the same engine plays live in the page or
 * renders offline (OfflineAudioContext) for level checks.
 */

const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];

interface Mood {
  /** MIDI note of the key's tonic, in the cellos' middle register. */
  key: number;
  scale: number[];
  /** Chord roots as scale degrees (0 = i, 5 = VI, 6 = VII …), one entry per `barsPerChord`. */
  prog: number[];
  barsPerChord: number;
  bpm: number;
  /** How often the lament sings (0–1 per phrase), how busy the harp is, drum weight, choir level, reverb. */
  lead: number;
  harp: number;
  drums: number;
  choir: number;
  space: number;
}

// One mood per chapter (prologue → write to me), then the credits.
const MOODS: Mood[] = [
  { key: 50, scale: AEOLIAN, prog: [0, 5, 2, 6], barsPerChord: 2, bpm: 84, lead: 0.5, harp: 0.25, drums: 0, choir: 0.9, space: 0.5 }, // D minor: the map unfolds
  { key: 53, scale: DORIAN, prog: [0, 3, 0, 6], barsPerChord: 2, bpm: 90, lead: 1, harp: 0.7, drums: 0.15, choir: 0.6, space: 0.42 }, // F dorian: the keep, people meeting
  { key: 45, scale: PHRYGIAN, prog: [0, 1, 0, 6], barsPerChord: 2, bpm: 80, lead: 0.6, harp: 0.2, drums: 0.4, choir: 0.5, space: 0.5 }, // A phrygian: the watchtowers
  { key: 48, scale: HARMONIC, prog: [0, 5, 3, 4], barsPerChord: 1, bpm: 96, lead: 0.8, harp: 0.35, drums: 0.75, choir: 0.45, space: 0.38 }, // C harmonic minor: the foundry at work
  { key: 52, scale: AEOLIAN, prog: [0, 5, 6, 2], barsPerChord: 2, bpm: 72, lead: 0.7, harp: 0.9, drums: 0, choir: 1, space: 0.66 }, // E minor: the sky
  { key: 50, scale: HARMONIC, prog: [0, 5, 6, 4], barsPerChord: 2, bpm: 84, lead: 0.9, harp: 0.5, drums: 0.2, choir: 0.7, space: 0.5 }, // D minor: write to me
  { key: 50, scale: DORIAN, prog: [0, 6, 3, 0], barsPerChord: 2, bpm: 76, lead: 0.6, harp: 0.6, drums: 0, choir: 0.8, space: 0.55 }, // credits
];

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const tone = (m: Mood, degree: number, octave = 0) => {
  const n = m.scale.length;
  const o = Math.floor(degree / n);
  const d = ((degree % n) + n) % n;
  return m.key + m.scale[d] + 12 * (o + octave);
};

/** A small seeded random source, so the music wanders but never jitters. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hallImpulse(ctx: BaseAudioContext, seconds = 3.8): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const r = rng(7);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const k = i / len;
      d[i] = i < ctx.sampleRate * 0.02 ? 0 : (r() * 2 - 1) * Math.pow(1 - k, 3) * (0.6 + 0.4 * Math.cos(k * 7 + ch));
    }
  }
  return buf;
}

// The lament's rhythms, as [onset, length] in eighth notes within a 3/4 bar (six eighths).
const RHYTHMS: [number, number][][] = [
  [[0, 3], [3, 3]],
  [[0, 4], [4, 2]],
  [[0, 2], [2, 1], [3, 1], [4, 2]],
  [[0, 6]],
  [[0, 2], [2, 2], [4, 2]],
];
// Which rhythms each bar of a four-bar phrase may use; the last bar always holds.
const PHRASE: number[][] = [[0, 1, 4], [2, 4, 1], [0, 1], [3]];

export class Score {
  readonly ctx: BaseAudioContext;
  private master: GainNode;
  private dry: GainNode;
  private wet: GainNode;
  private choir: { osc: OscillatorNode[] }[] = [];
  private choirGain: GainNode;
  private noise: AudioBuffer;
  private mood = 0;
  private pending = 0;
  private next = 0;
  private step = 0;
  private bar = 0;
  private phraseBar = 0;
  private singing = false;
  private melody = 7;
  private rand = rng(1066);
  private motion = 0;
  private level = 1.0;

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    comp.attack.value = 0.008;
    comp.release.value = 0.35;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp).connect(ctx.destination);

    this.dry = ctx.createGain();
    this.dry.connect(this.master);
    const verb = ctx.createConvolver();
    verb.buffer = hallImpulse(ctx);
    this.wet = ctx.createGain();
    this.wet.gain.value = MOODS[0].space;
    this.wet.connect(verb).connect(this.master);

    // the choir: two held voices, each three detuned saws through an "aah" vowel (two formants)
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 700;
    f1.Q.value = 5;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = 1150;
    f2.Q.value = 7;
    const vowel = ctx.createGain();
    vowel.gain.value = 1;
    vowel.connect(f1);
    vowel.connect(f2);
    this.choirGain = ctx.createGain();
    this.choirGain.gain.value = MOODS[0].choir * 0.22;
    const swell = ctx.createOscillator();
    swell.frequency.value = 0.09;
    const swellDepth = ctx.createGain();
    swellDepth.gain.value = 0.035;
    swell.connect(swellDepth).connect(this.choirGain.gain);
    swell.start(0);
    f1.connect(this.choirGain);
    f2.connect(this.choirGain);
    this.choirGain.connect(this.dry);
    const choirSend = ctx.createGain();
    choirSend.gain.value = 1.4;
    this.choirGain.connect(choirSend).connect(this.wet);
    const m0 = MOODS[0];
    [tone(m0, 0), tone(m0, 4)].forEach((note) => {
      const osc = [-9, 0, 8].map((cents) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(note);
        o.detune.value = cents;
        const g = ctx.createGain();
        g.gain.value = 0.12;
        o.connect(g).connect(vowel);
        o.start(0);
        return o;
      });
      this.choir.push({ osc });
    });

    const n = Math.floor(ctx.sampleRate * 0.12);
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    const r = rng(11);
    for (let i = 0; i < n; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / n, 4);
  }

  /** Fades the whole score in or out. */
  fade(on: boolean, seconds = 2.2): void {
    const t = this.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(on ? this.level : 0, t + seconds);
  }

  /** Lowers the score while something else needs attention (a letter being written). */
  duck(on: boolean): void {
    this.level = on ? 0.4 : 1.0;
    this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.6);
  }

  /** Chapter index. The new key arrives on the next barline. */
  setMood(i: number): void {
    this.pending = Math.max(0, Math.min(MOODS.length - 1, i));
  }

  /** How fast the camera is moving, 0 (still) to 1 (flying). */
  setMotion(v: number): void {
    this.motion = Math.max(0, Math.min(1, v));
  }

  /* ---------- instruments ---------- */

  private out(wet = 1): GainNode {
    const g = this.ctx.createGain();
    g.connect(this.dry);
    if (wet > 0) {
      const s = this.ctx.createGain();
      s.gain.value = wet;
      g.connect(s).connect(this.wet);
    }
    return g;
  }

  /** A bowed string: two detuned saws, a body filter, a slow bow attack and a late vibrato. */
  private bow(t: number, midi: number, dur: number, vel: number, opts: { attack: number; bright: number; vibrato: number; wet: number }): void {
    const ctx = this.ctx;
    const f = mtof(midi);
    const out = this.out(opts.wet);
    const amp = ctx.createGain();
    const end = t + dur;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel, t + opts.attack);
    amp.gain.setValueAtTime(vel, Math.max(t + opts.attack, end - 0.05));
    amp.gain.exponentialRampToValueAtTime(0.0005, end + 0.45);
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = Math.min(opts.bright, f * 6);
    body.Q.value = 0.8;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.1 + this.rand() * 0.6;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(opts.vibrato, t + Math.min(0.5, dur * 0.6));
    lfo.connect(depth);
    [-6, 6].forEach((cents, k) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = cents;
      depth.connect(o.detune);
      o.connect(body);
      o.start(t);
      o.stop(end + 0.5);
      if (k === 0) o.onended = () => out.disconnect();
    });
    body.connect(amp).connect(out);
    lfo.start(t);
    lfo.stop(end + 0.5);
  }

  /** A harp string: harmonic partials, each dying away faster than the one below. */
  private harp(t: number, midi: number, vel: number): void {
    const ctx = this.ctx;
    const f = mtof(midi);
    const out = this.out(1.2);
    ([[1, 1, 2.2], [2, 0.45, 1.2], [3, 0.2, 0.7], [4, 0.1, 0.4]] as const).forEach(([h, a, life]) => {
      if (f * h > 9000) return;
      const o = ctx.createOscillator();
      o.frequency.value = f * h;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel * a, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0005, t + life);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + life + 0.05);
      if (h === 1) o.onended = () => out.disconnect();
    });
  }

  /** A war drum: a falling low tone and a short thump of filtered noise. */
  private drum(t: number, vel: number, pitch = 62): void {
    const ctx = this.ctx;
    const out = this.out(0.5);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(pitch, t);
    o.frequency.exponentialRampToValueAtTime(pitch * 0.5, t + 0.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 1.1);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 1.15);
    o.onended = () => out.disconnect();
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const ng = ctx.createGain();
    ng.gain.value = vel * 0.9;
    src.connect(lp).connect(ng).connect(out);
    src.start(t);
  }

  /* ---------- the sequencer ---------- */

  /** Everything that happens in one 3/4 bar, scheduled at its downbeat. */
  private playBar(t: number, eighth: number): void {
    if (this.pending !== this.mood) {
      this.mood = this.pending;
      this.bar = 0;
      this.phraseBar = 0;
      const m = MOODS[this.mood];
      this.wet.gain.setTargetAtTime(m.space, t, 1.2);
      this.choirGain.gain.setTargetAtTime(m.choir * 0.22, t, 1.5);
      this.drum(t, 0.55, 52); // a new land: one deep stroke on the barline
    }
    const m = MOODS[this.mood];
    const deg = m.prog[Math.floor(this.bar / m.barsPerChord) % m.prog.length];
    const second = this.bar % m.barsPerChord === 1;

    // the choir moves to the new chord's root and fifth
    [tone(m, deg), tone(m, deg + 4)].forEach((note, v) => {
      this.choir[v].osc.forEach((o) => o.frequency.setTargetAtTime(mtof(note), t, 0.35));
    });

    // cellos: a lilting broken chord, low root, then fifth, then a reach upward
    const cello = { attack: 0.05, bright: 1100, vibrato: 7, wet: 0.6 };
    const root = tone(m, deg, -1);
    const fifth = tone(m, deg + 4, -1);
    const third = tone(m, deg + 2, 0);
    const pattern: [number, number, number][] = second
      ? [[0, root, 2], [2, fifth, 1], [3, third, 1], [4, fifth, 2]]
      : [[0, root, 2], [2, fifth, 1], [3, root + 12, 1], [4, third, 2]];
    pattern.forEach(([pos, note, len], k) => this.bow(t + pos * eighth, note, len * eighth * 0.92, k === 0 ? 0.075 : 0.055, cello));
    // a held bass an octave down under the first beat
    this.bow(t, tone(m, deg, -2), eighth * 5.5, 0.05, { attack: 0.12, bright: 500, vibrato: 3, wet: 0.5 });

    // the lament: four-bar phrases, each bar's strong beat on a chord tone, the last bar held on the root
    if (this.phraseBar === 0) this.singing = this.rand() < m.lead;
    if (this.singing) {
      const choice = PHRASE[this.phraseBar];
      const rhythm = RHYTHMS[choice[Math.floor(this.rand() * choice.length)]];
      rhythm.forEach(([pos, len], k) => {
        if (this.phraseBar === 3) {
          this.melody = deg + 7 * Math.round((this.melody - deg) / 7);
        } else if (k === 0) {
          const chordTones = [deg, deg + 2, deg + 4, deg + 7, deg + 9, deg + 11];
          this.melody = chordTones.reduce((a, b) => (Math.abs(b - this.melody) < Math.abs(a - this.melody) ? b : a));
        } else {
          this.melody += this.rand() < 0.5 ? -1 : 1;
        }
        this.melody = Math.max(5, Math.min(13, this.melody));
        const lead = { attack: 0.16, bright: 2400, vibrato: 14, wet: 1 };
        this.bow(t + pos * eighth, tone(m, this.melody), len * eighth * 0.96, 0.07, lead);
      });
    }

    // the harp answers in the gaps, high and sparse
    [1, 3, 5].forEach((pos, k) => {
      if (this.rand() < m.harp * (this.singing ? 0.45 : 0.8)) this.harp(t + pos * eighth, tone(m, deg + k * 2, 2), 0.05);
    });

    this.bar++;
    this.phraseBar = (this.phraseBar + 1) % 4;
  }

  /** Schedules every note that starts before `until` (seconds on the context clock). */
  scheduleUntil(until: number): void {
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    while (this.next < until) {
      const m = MOODS[this.pending === this.mood ? this.mood : this.pending];
      const eighth = 60 / m.bpm / 2;
      const t = this.next;
      const pos = this.step % 6;
      if (pos === 0) this.playBar(t, eighth);
      const mood = MOODS[this.mood];
      // drums: the chapter's own weight on the downbeat, and more of them while the camera flies
      const fly = this.motion;
      if (pos === 0 && (mood.drums > 0 || fly > 0.15)) this.drum(t, 0.16 + mood.drums * 0.22 + fly * 0.3, 60);
      if (pos === 3 && this.rand() < mood.drums * 0.6 + fly * 0.8) this.drum(t, 0.1 + fly * 0.22, 74);
      if (fly > 0.45 && pos >= 4 && this.rand() < fly) this.drum(t, 0.08 + fly * 0.14, 88);
      this.next += eighth;
      this.step++;
    }
  }
}

/** The live player: a Score on the page's AudioContext with a lookahead scheduler. */
export class Player {
  private score: Score;
  private timer = 0;
  private on = false;

  constructor() {
    this.score = new Score(new AudioContext({ latencyHint: 'playback' }));
  }

  get context(): AudioContext { return this.score.ctx as AudioContext; }

  async start(): Promise<void> {
    if (this.on) return;
    this.on = true;
    await this.context.resume();
    this.score.fade(true);
    const pump = () => this.score.scheduleUntil(this.context.currentTime + 0.3);
    pump();
    this.timer = window.setInterval(pump, 60);
  }

  stop(): void {
    if (!this.on) return;
    this.on = false;
    this.score.fade(false, 1.2);
    window.setTimeout(() => {
      if (this.on) return;
      clearInterval(this.timer);
      void this.context.suspend();
    }, 1300);
  }

  setMood(i: number): void { this.score.setMood(i); }
  setMotion(v: number): void { this.score.setMotion(v); }
  duck(on: boolean): void { this.score.duck(on); }

  /** Pauses with the tab and comes back with it. */
  setHidden(hidden: boolean): void {
    if (!this.on) return;
    if (hidden) void this.context.suspend();
    else void this.context.resume();
  }
}
