/**
 * Kerr black hole shadow outline (Bardeen 1973) for a distant observer in the
 * equatorial plane, in units of M. Returns a closed loop of [alpha, beta] points.
 */
export function kerrShadow(a: number, n = 240): [number, number][] {
  if (a < 0.005) {
    const R = Math.sqrt(27);
    const out: [number, number][] = [];
    for (let i = 0; i <= 2 * n; i++) {
      const th = (Math.PI * 2 * i) / (2 * n);
      out.push([R * Math.cos(th), R * Math.sin(th)]);
    }
    return out;
  }
  const r1 = 2 * (1 + Math.cos((2 / 3) * Math.acos(-a))); // prograde photon orbit
  const r2 = 2 * (1 + Math.cos((2 / 3) * Math.acos(a))); // retrograde photon orbit
  const up: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const r = r1 + ((r2 - r1) * (1 - Math.cos((Math.PI * i) / n))) / 2;
    const xi = (r * r - a * a - r * (r * r - 2 * r + a * a)) / (a * (r - 1));
    const eta = (r ** 3 * (4 * a * a - r * (r - 3) ** 2)) / (a * a * (r - 1) ** 2);
    up.push([-xi, Math.sqrt(Math.max(0, eta))]);
  }
  return up.concat(up.slice().reverse().map(([x, y]) => [x, -y] as [number, number]));
}

/** The outline recentred on its own midpoint, as used for the 3D lens. */
export function centredShadow(a: number, n = 120): [number, number][] {
  const pts = kerrShadow(a, n);
  const xs = pts.map((p) => p[0]);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  return pts.map(([x, y]) => [x - mid, y]);
}

interface PlotColors { ink: string; soft: string; mark: string }

/** Draws the interactive shadow plate used in the Kerr case study. */
export function drawKerrPlot(cv: HTMLCanvasElement, a: number, c: PlotColors): void {
  const w = cv.clientWidth;
  if (!w) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.round(w * dpr);
  if (cv.width !== px) {
    cv.width = px;
    cv.height = px;
  }
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, w);
  const s = w / 17, cx = w / 2;
  const X = (v: number) => cx + v * s, Y = (v: number) => cx - v * s;
  const fs = Math.max(10, Math.round(w * 0.024)), hs = Math.max(13, Math.round(w * 0.032));
  const minus = (v: number) => String(v).replace('-', '−');

  g.lineWidth = 1;
  g.strokeStyle = c.soft;
  g.globalAlpha = 0.35;
  g.beginPath();
  g.moveTo(X(-8), cx); g.lineTo(X(8), cx); g.moveTo(cx, Y(8)); g.lineTo(cx, Y(-8));
  g.stroke();
  g.globalAlpha = 0.9;
  g.fillStyle = c.soft;
  g.font = `400 ${fs}px "JetBrains Mono Variable", ui-monospace, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  for (let v = -6; v <= 6; v += 2) {
    if (!v) continue;
    g.fillText(minus(v), X(v), cx + 6);
    g.beginPath(); g.moveTo(X(v), cx - 3); g.lineTo(X(v), cx + 3); g.stroke();
  }
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  for (let v = -6; v <= 6; v += 2) {
    if (!v) continue;
    g.fillText(minus(v), cx - 7, Y(v));
    g.beginPath(); g.moveTo(cx - 3, Y(v)); g.lineTo(cx + 3, Y(v)); g.stroke();
  }
  g.textBaseline = 'bottom';
  g.fillText('α / M', X(8.3), cx - 6);
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText('β / M', cx + 8, Y(8.3));

  g.globalAlpha = 0.75;
  g.setLineDash([4, 5]);
  g.beginPath();
  g.arc(cx, cx, Math.sqrt(27) * s, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);

  const pts = kerrShadow(a);
  g.globalAlpha = 1;
  g.fillStyle = c.ink;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
  g.closePath();
  g.fill();
  g.strokeStyle = c.mark;
  g.lineWidth = 1.6;
  g.stroke();

  g.font = `400 ${hs}px "Fraunces Variable", Georgia, serif`;
  g.textBaseline = 'alphabetic';
  g.fillStyle = c.soft;
  const d45 = Math.sqrt(27) / Math.SQRT2;
  g.fillText('a = 0', X(d45) + 6, Y(d45) - 4);
  if (a >= 0.3) {
    const minX = Math.min(...pts.map((p) => p[0]));
    g.fillStyle = c.mark;
    g.strokeStyle = c.mark;
    g.lineWidth = 1;
    g.font = `italic 400 ${hs}px "Fraunces Variable", Georgia, serif`;
    g.fillText('light moving with the spin', X(-8.2), Y(7.1));
    g.fillText('gets closer on this side', X(-8.2), Y(7.1) + hs * 1.15);
    g.beginPath();
    g.moveTo(X(-5.6), Y(5.6));
    g.quadraticCurveTo(X(minX - 1.4), Y(4.4), X(minX) - 3, Y(1.5));
    g.stroke();
  }
  cv.setAttribute(
    'aria-label',
    a < 0.05
      ? `Black hole shadow at spin ${a.toFixed(2)}: a circle matching the dashed non-spinning reference.`
      : `Black hole shadow at spin ${a.toFixed(2)}: flattened on one side and shifted sideways compared with the dashed non-spinning circle.`,
  );
}
