import { rng, gauss } from './rng';

/**
 * Illustrative TESS light curve: one 27-day sector, four transits 6.9 days apart,
 * and the mid-sector gap where TESS pauses to downlink data. Not a real target.
 */
export const LC = { T: 27, P: 6.9, t0: 3.1, depth: 0.0032, dur: 0.24 } as const;
export const trend = (t: number) => 0.00035 * Math.sin(t / 4.3);
export const F0 = 0.9945;
export const F1 = 1.0025;

export type LcPoint = [t: number, flux: number, phase: number];

export const points: LcPoint[] = (() => {
  const r = rng(1337);
  const out: LcPoint[] = [];
  const N = 1000;
  for (let i = 0; i < N; i++) {
    const t = ((i + r() * 0.4) * LC.T) / N;
    if (t > 13.15 && t < 14.3) continue;
    let f = 1 + trend(t) + gauss(r) * 0.00048;
    let ph = (((t - LC.t0) % LC.P) + LC.P) % LC.P;
    if (ph > LC.P / 2) ph -= LC.P;
    const x = Math.abs(ph) / (LC.dur / 2);
    if (x < 1) f -= LC.depth * (1 - 0.25 * x ** 6);
    out.push([t, f, ph]);
  }
  return out;
})();

const dots = (pts: [number, number][], X: (v: number) => number, Y: (v: number) => number) => {
  let d = '';
  for (const [a, b] of pts) d += `M${X(a).toFixed(1)} ${Y(b).toFixed(1)}h0`;
  return d;
};

/** A hand-drawn loop, slightly open, for circling the transit. */
export function wobble(cx: number, cy: number, rx: number, ry: number, seed: number): string {
  const r = rng(seed);
  const n = 56, start = -2.1, sweep = Math.PI * 2 * 1.1;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = start + (sweep * i) / n;
    const k = 1 + 0.035 * Math.sin(a * 2.3 + seed) + (r() - 0.5) * 0.025 + (0.07 * i) / n;
    d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rx * k).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * k).toFixed(1);
  }
  return d;
}

const minus = (v: number) => String(v).replace('-', '−');
const fluxTicks = [0.996, 0.998, 1.0, 1.002];

function axes(W: number, H: number, l: number, r: number, t: number, b: number, Y: (v: number) => number, xTicks: [number, number][], xLabel: string) {
  let s = '';
  for (const v of fluxTicks) {
    s += `<line class="grid" x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}"/>`;
    s += `<text class="tk" x="${l - 10}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(3)}</text>`;
  }
  for (const [x, label] of xTicks) {
    s += `<line class="ax" x1="${x}" x2="${x}" y1="${H - b}" y2="${H - b + 5}"/>`;
    s += `<text class="tk" x="${x}" y="${H - b + 22}" text-anchor="middle">${minus(label)}</text>`;
  }
  s += `<line class="ax" x1="${l}" x2="${W - r}" y1="${H - b}" y2="${H - b}"/><line class="ax" x1="${l}" x2="${l}" y1="${t - 6}" y2="${H - b}"/>`;
  s += `<text class="lab" x="${(l + W - r) / 2}" y="${H - 6}" text-anchor="middle">${xLabel}</text>`;
  s += `<text class="lab" transform="translate(15 ${(t + H - b) / 2}) rotate(-90)" text-anchor="middle">Normalized flux</text>`;
  return s;
}

/** Full-sector plot with the period bracket and the circled second transit. */
export function rawPlot(): string {
  const W = 680, H = 250, l = 66, r = 14, t = 46, b = 48;
  const X = (v: number) => l + (v / LC.T) * (W - l - r);
  const Y = (v: number) => t + ((F1 - v) / (F1 - F0)) * (H - t - b);
  let s = axes(W, H, l, r, t, b, Y, [0, 5, 10, 15, 20, 25].map((d) => [X(d), d]), 'Time (days)');
  s += `<path class="pts" d="${dots(points.map((p) => [p[0], p[1]]), X, Y)}"/>`;
  const a = X(LC.t0 + LC.P), c = X(LC.t0 + 2 * LC.P), y = t - 18;
  s += `<path class="per" d="M${a} ${y + 7}V${y}H${c}V${y + 7}"/>`;
  s += `<text class="ann" x="${(a + c) / 2}" y="${y - 7}" text-anchor="middle">P ≈ 6.9 d</text>`;
  s += `<path class="mark" d="${wobble(a, Y(0.997), 15, 32, 11)}"/>`;
  s += `<text class="ann" x="${a + 22}" y="${Y(0.9962)}">a dip worth</text><text class="ann" x="${a + 22}" y="${Y(0.9962) + 18}">checking</text>`;
  return s;
}

/** Phase-folded plot with the box model BLS fits. */
export function foldPlot(): string {
  const W = 320, H = 250, l = 62, r = 12, t = 20, b = 48;
  const X = (v: number) => l + ((v + 12) / 24) * (W - l - r);
  const Y = (v: number) => t + ((F1 - v) / (F1 - F0)) * (H - t - b);
  let s = axes(W, H, l, r, t, b, Y, [-12, -6, 0, 6, 12].map((h) => [X(h), h]), 'Hours from mid-transit');
  const fp = points
    .filter((p) => Math.abs(p[2] * 24) <= 12)
    .map((p) => [p[2] * 24, p[1] - trend(p[0])] as [number, number]);
  s += `<path class="pts" d="${dots(fp, X, Y)}"/>`;
  const hd = (LC.dur / 2) * 24, bot = 1 - LC.depth * 0.95;
  s += `<path class="model" d="M${X(-12)} ${Y(1)}H${X(-hd)}V${Y(bot)}H${X(hd)}V${Y(1)}H${X(12)}"/>`;
  s += `<text class="ann" x="${X(4.2)}" y="${Y(0.9958)}">box model</text>`;
  return s;
}

/** A dark console screen for the Explorations board: the sector, with the second transit circled. */
export function drawScreen(ctx: CanvasRenderingContext2D, w: number, h: number, c: { bg: string; ink: string; mark: string; rule: string; label: string }) {
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = c.rule;
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  const l = w * 0.07, r = w * 0.04, t = h * 0.2, b = h * 0.16;
  ctx.lineWidth = 1;
  for (const v of [0.996, 0.998, 1.0, 1.002]) {
    const y = t + ((F1 - v) / (F1 - F0)) * (h - t - b);
    ctx.beginPath();
    ctx.moveTo(l, y);
    ctx.lineTo(w - r, y);
    ctx.stroke();
  }
  const X = (v: number) => l + (v / LC.T) * (w - l - r);
  const Y = (v: number) => t + ((F1 - v) / (F1 - F0)) * (h - t - b);
  ctx.fillStyle = c.ink;
  for (const [tt, f] of points) {
    ctx.beginPath();
    ctx.arc(X(tt), Y(f), Math.max(1.2, w / 700), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = c.mark;
  ctx.lineWidth = Math.max(2, w / 260);
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(wobble(X(LC.t0 + LC.P), Y(0.997), w * 0.025, h * 0.13, 7)));
  ctx.fillStyle = c.label;
  ctx.font = `500 ${Math.round(h * 0.07)}px "JetBrains Mono Variable", monospace`;
  ctx.fillText('TESS · NORMALIZED FLUX · 27 DAYS', l, h * 0.12);
}
