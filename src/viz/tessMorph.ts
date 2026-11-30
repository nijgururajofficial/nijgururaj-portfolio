import { points, trend, LC, F0, F1 } from '../lib/tess';
import { animate, prefersReducedMotion } from '../gl/core';

/*
  The TESS light curve, drawn as ~1,000 points that physically move: from the raw 27-day
  sector to the curve folded at the 6.9-day period, where four faint dips stack into one
  clear transit. Points outside the fold window fade away as they travel.
*/

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const LABEL = { raw: 'Fold at P = 6.9 d', folded: 'Show raw sector' };

export function mountTess(canvas: HTMLCanvasElement, toggle: HTMLButtonElement | null): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = prefersReducedMotion();
  const halfDur = (LC.dur / 2) * 24;
  const pts = points.map(([t, f, ph]) => {
    const hours = ph * 24;
    return { rx: t / LC.T, ry: f, fx: (hours + 12) / 24, fy: f - trend(t), inWindow: Math.abs(hours) <= 12, transit: Math.abs(hours) < halfDur };
  });

  let k = 0, from = 0, to = 0, start = -10, clock = 0, lastFlip = 0;
  let auto = !reduced;
  const setTarget = (target: number) => {
    from = k;
    to = target;
    start = reduced ? clock - 10 : clock;
    toggle?.setAttribute('aria-pressed', String(target === 1));
    if (toggle) toggle.textContent = target === 1 ? LABEL.folded : LABEL.raw;
  };

  const draw = (time: number) => {
    clock = time;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (auto && time - lastFlip > 4.8) { lastFlip = time; setTarget(to === 1 ? 0 : 1); }
    k = from + (to - from) * ease(Math.min(1, (time - start) / 1.6));

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.6, 0, w * 0.5, h * 0.6, w * 0.7);
    g.addColorStop(0, 'rgba(76,125,255,0.10)');
    g.addColorStop(1, 'rgba(7,8,11,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const L = w * 0.07, R = w * 0.05, T = h * 0.24, B = h * 0.16;
    const X = (u: number) => L + u * (w - L - R);
    const Y = (f: number) => T + ((F1 - f) / (F1 - F0)) * (h - T - B);

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = dpr;
    for (const v of [0.996, 0.998, 1.0, 1.002]) {
      ctx.beginPath();
      ctx.moveTo(L, Y(v));
      ctx.lineTo(w - R, Y(v));
      ctx.stroke();
    }

    const r = 1.35 * dpr;
    for (const q of pts) {
      const a = q.inWindow ? 1 : 1 - k;
      if (a < 0.02) continue;
      ctx.globalAlpha = (q.transit ? 0.95 : 0.5) * a;
      ctx.fillStyle = q.transit ? '#ff9a52' : '#cdbd9f';
      ctx.beginPath();
      ctx.arc(X(q.rx + (q.fx - q.rx) * k), Y(q.ry + (q.fy - q.ry) * k), q.transit ? r * 1.4 : r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (k > 0.02) {
      const bot = 1 - LC.depth * 0.95;
      const hx = (hrs: number) => X((hrs + 12) / 24);
      ctx.globalAlpha = k;
      ctx.strokeStyle = '#e2c48c';
      ctx.lineWidth = 2 * dpr;
      ctx.shadowColor = '#c9a46a';
      ctx.shadowBlur = 10 * dpr;
      ctx.beginPath();
      ctx.moveTo(hx(-12), Y(1));
      ctx.lineTo(hx(-halfDur), Y(1));
      ctx.lineTo(hx(-halfDur), Y(bot));
      ctx.lineTo(hx(halfDur), Y(bot));
      ctx.lineTo(hx(halfDur), Y(1));
      ctx.lineTo(hx(12), Y(1));
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.font = `500 ${11 * dpr}px "Geist Mono Variable", ui-monospace, monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#9e8f75';
    const ty = 18 * dpr;
    ctx.globalAlpha = 1 - k;
    ctx.fillText('NORMALIZED FLUX · 27-DAY SECTOR', L, ty);
    ctx.globalAlpha = k;
    ctx.fillText('FOLDED AT 6.9 DAYS · ±12 HOURS', L, ty);
    ctx.globalAlpha = 1;
  };

  const runner = animate(canvas, draw, { still: reduced, stillTime: 0 });
  toggle?.addEventListener('click', () => {
    auto = false;
    setTarget(to === 1 ? 0 : 1);
    runner.redraw();
  });
}
