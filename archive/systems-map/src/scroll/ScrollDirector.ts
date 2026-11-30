import { smoothstep } from '../lib/rng';

export interface Pose {
  /** The realm the camera is leaving (or holding at). */
  i: number;
  /** Eased progress toward realm i + 1; 0 while holding at i. */
  f: number;
}

const HOLD_START = 0.18;
const HOLD_END = 0.78;

/**
 * Maps native scroll position to camera progress. Nothing here hijacks scrolling:
 * the director only reads window.scrollY and damps a copy of it for the scene.
 */
export class ScrollDirector {
  readonly sections: HTMLElement[];
  readonly count: number;
  holdStart: number[] = [];
  holdEnd: number[] = [];
  smoothed = 0;
  current = 0;
  private listeners = new Set<(i: number) => void>();

  constructor(sections: HTMLElement[]) {
    this.sections = sections;
    this.count = sections.length;
    this.measure();
    this.smoothed = window.scrollY;
    addEventListener('scroll', () => this.updateCurrent(), { passive: true });
    new ResizeObserver(() => this.measure()).observe(document.body);
  }

  measure(): void {
    const y = window.scrollY;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    this.sections.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const top = r.top + y;
      // whole pixels: scrollY lands on integers, and a fractional hold start would read as "still arriving"
      this.holdStart[i] = i === 0 ? 0 : Math.round(Math.min(maxScroll, top + HOLD_START * r.height));
      this.holdEnd[i] = i === this.count - 1 ? Math.max(this.holdStart[i], maxScroll) : Math.round(top + HOLD_END * r.height);
    });
    this.updateCurrent();
  }

  snapY(i: number): number {
    return this.holdStart[Math.max(0, Math.min(this.count - 1, i))] ?? 0;
  }

  tick(dt: number): void {
    const target = window.scrollY;
    const d = target - this.smoothed;
    this.smoothed = Math.abs(d) < 0.25 ? target : this.smoothed + d * (1 - Math.exp(-6 * dt));
  }

  /** Jump the damped value straight to the real scroll position (used behind the veil). */
  cut(): void {
    this.smoothed = window.scrollY;
    this.updateCurrent();
  }

  get settled(): boolean {
    return Math.abs(window.scrollY - this.smoothed) < 0.5;
  }

  pose(y = this.smoothed): Pose {
    const n = this.count;
    if (y <= this.holdEnd[0]) return { i: 0, f: 0 };
    for (let i = 0; i < n - 1; i++) {
      if (y < this.holdStart[i + 1] - 1) {
        if (y <= this.holdEnd[i] + 1) return { i, f: 0 };
        const lin = (y - this.holdEnd[i]) / Math.max(1, this.holdStart[i + 1] - this.holdEnd[i]);
        return { i, f: smoothstep(0, 1, lin) };
      }
    }
    return { i: n - 1, f: 0 };
  }

  /** Per-realm assembly, 0 to 1. A realm builds itself during the second half of the approach. */
  assembly(out: number[], y = this.smoothed): number[] {
    out[0] = 1;
    for (let i = 1; i < this.count; i++) {
      const from = this.holdEnd[i - 1] + 0.35 * (this.holdStart[i] - this.holdEnd[i - 1]);
      out[i] = smoothstep(from, this.holdStart[i], y);
    }
    return out;
  }

  /** Per-realm hold weight: 1 inside the hold window, fading over a quarter of each transit. */
  weights(out: number[], y = this.smoothed): number[] {
    for (let i = 0; i < this.count; i++) {
      const before = i > 0 ? 0.25 * (this.holdStart[i] - this.holdEnd[i - 1]) : 1;
      const after = i < this.count - 1 ? 0.25 * (this.holdStart[i + 1] - this.holdEnd[i]) : 1;
      if (y < this.holdStart[i]) out[i] = Math.max(0, 1 - (this.holdStart[i] - y) / Math.max(1, before));
      else if (y > this.holdEnd[i]) out[i] = Math.max(0, 1 - (y - this.holdEnd[i]) / Math.max(1, after));
      else out[i] = 1;
    }
    return out;
  }

  realmAt(y: number): number {
    for (let i = 0; i < this.count - 1; i++) {
      if (y < (this.holdEnd[i] + this.holdStart[i + 1]) / 2) return i;
    }
    return this.count - 1;
  }

  onRealm(cb: (i: number) => void): () => void {
    this.listeners.add(cb);
    cb(this.current);
    return () => this.listeners.delete(cb);
  }

  private updateCurrent(): void {
    const i = this.realmAt(window.scrollY);
    if (i !== this.current) {
      this.current = i;
      this.listeners.forEach((cb) => cb(i));
    }
  }
}
