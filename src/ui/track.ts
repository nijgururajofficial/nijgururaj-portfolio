/**
 * Plays a recorded score from /public: two audio elements take turns, crossfading for a few
 * seconds at the loop point, so a track with an ending still loops without a gap or a cut.
 * Volume runs through Web Audio gain nodes (iOS ignores `audio.volume`), which gives smooth
 * fades in, out and under a letter. Nothing downloads until the visitor turns sound on.
 */
const XFADE = 3;

export interface Track {
  src: string;
  /** Where the music really ends (s), before any trailing silence; the crossfade finishes here. */
  end?: number;
  /** Playback gain. A track mastered loud for streaming needs taking down to sit under reading. */
  level?: number;
}

export class TrackPlayer {
  private ctx: AudioContext;
  private decks: { el: HTMLAudioElement; gain: GainNode }[];
  private master: GainNode;
  private live = 0;
  private on = false;
  private level: number;
  private base: number;
  private end: number;
  private timer = 0;
  private turning = false;

  constructor({ src, end = Infinity, level = 1 }: Track, onError: () => void) {
    this.base = this.level = level;
    this.end = end;
    this.ctx = new AudioContext({ latencyHint: 'playback' });
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.decks = [0, 1].map((i) => {
      const el = new Audio();
      el.preload = i === 0 ? 'auto' : 'none';
      el.src = src;
      el.addEventListener('error', onError, { once: true });
      const gain = this.ctx.createGain();
      gain.gain.value = i === 0 ? 1 : 0;
      this.ctx.createMediaElementSource(el).connect(gain).connect(this.master);
      return { el, gain };
    });
  }

  /** Must be called from the click that turned sound on (browsers require a gesture). */
  start(): Promise<void> {
    if (this.on) return Promise.resolve();
    this.on = true;
    const playing = Promise.all([this.ctx.resume(), this.decks[this.live].el.play()]).then(() => undefined);
    this.ramp(this.master.gain, this.level, 2.4);
    clearInterval(this.timer);
    this.timer = window.setInterval(() => this.watch(), 250);
    return playing;
  }

  stop(): void {
    if (!this.on) return;
    this.on = false;
    this.ramp(this.master.gain, 0, 1.2);
    window.setTimeout(() => {
      if (this.on) return;
      clearInterval(this.timer);
      this.decks.forEach((d) => d.el.pause());
    }, 1300);
  }

  /** Lowers the score while a letter is open. */
  duck(on: boolean): void {
    this.level = this.base * (on ? 0.35 : 1);
    if (this.on) this.ramp(this.master.gain, this.level, 0.8);
  }

  /** Pauses with the tab and comes back with it. */
  setHidden(hidden: boolean): void {
    if (!this.on) return;
    const deck = this.decks[this.live].el;
    if (hidden) deck.pause();
    else void deck.play().catch(() => undefined);
  }

  // A recorded track keeps its own shape; chapters and camera motion don't change it.
  setMood(): void {}
  setMotion(): void {}

  private ramp(p: AudioParam, to: number, seconds: number): void {
    const t = this.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(to, t + seconds);
  }

  /** Near the end of the live deck, start the other from the top and crossfade into it. */
  private watch(): void {
    const a = this.decks[this.live];
    const left = Math.min(a.el.duration, this.end) - a.el.currentTime;
    if (!this.on || this.turning || !Number.isFinite(left) || left > XFADE + 0.3) return;
    this.turning = true;
    const next = 1 - this.live;
    const b = this.decks[next];
    b.el.currentTime = 0;
    void b.el.play().then(() => {
      this.ramp(b.gain.gain, 1, XFADE);
      this.ramp(a.gain.gain, 0, XFADE);
      window.setTimeout(() => {
        a.el.pause();
        a.el.currentTime = 0;
        this.live = next;
        this.turning = false;
      }, XFADE * 1000 + 200);
    }).catch(() => { this.turning = false; });
  }
}
