import { MAP_W, MAP_D, COAST, SITES, field, elevation } from './world';
import { rng } from '../lib/rng';

/*
  The printed map: parchment with hill shading, a hatched sea, a hand-inked coastline with
  ripple lines, contour lines, a graticule, rhumb lines, a compass rose, engraved names and a
  cartouche. Drawn once on canvas at load. The same image covers the terrain and the hex
  tiles, so a tile can lift out of the map without a seam.
*/

const TW = 4096;
const TH = Math.round((TW * MAP_D) / MAP_W);
const GW = 640;
const GH = Math.round((GW * MAP_D) / MAP_W);

const toWorld = (u: number, v: number): [number, number] => [(u - 0.5) * MAP_W, (v - 0.5) * MAP_D];
const toPx = (x: number, z: number): [number, number] => [(x / MAP_W + 0.5) * TW, (z / MAP_D + 0.5) * TH];

type Grid = Float32Array;

function sampleGrids() {
  const F: Grid = new Float32Array(GW * GH);
  const H: Grid = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const [x, z] = toWorld(i / (GW - 1), j / (GH - 1));
      F[j * GW + i] = field(x, z);
      H[j * GW + i] = elevation(x, z, false);
    }
  }
  return { F, H };
}

/** Marching squares: every segment where the grid crosses `level`, as canvas coordinates. */
function contour(g: Grid, level: number, path: Path2D) {
  const sx = TW / (GW - 1), sy = TH / (GH - 1);
  const lerp = (a: number, b: number) => (level - a) / (b - a);
  for (let j = 0; j < GH - 1; j++) {
    for (let i = 0; i < GW - 1; i++) {
      const a = g[j * GW + i], b = g[j * GW + i + 1], c = g[(j + 1) * GW + i + 1], d = g[(j + 1) * GW + i];
      const idx = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      const top: [number, number] = [(i + lerp(a, b)) * sx, j * sy];
      const right: [number, number] = [(i + 1) * sx, (j + lerp(b, c)) * sy];
      const bottom: [number, number] = [(i + lerp(d, c)) * sx, (j + 1) * sy];
      const left: [number, number] = [i * sx, (j + lerp(a, d)) * sy];
      const seg = (p: [number, number], q: [number, number]) => { path.moveTo(p[0], p[1]); path.lineTo(q[0], q[1]); };
      switch (idx) {
        case 1: case 14: seg(left, bottom); break;
        case 2: case 13: seg(bottom, right); break;
        case 3: case 12: seg(left, right); break;
        case 4: case 11: seg(top, right); break;
        case 5: seg(left, top); seg(bottom, right); break;
        case 6: case 9: seg(top, bottom); break;
        case 7: case 8: seg(left, top); break;
        case 10: seg(top, right); seg(left, bottom); break;
      }
    }
  }
}

function bilinear(g: Grid, u: number, v: number) {
  const x = u * (GW - 1), y = v * (GH - 1);
  const i = Math.min(GW - 2, Math.floor(x)), j = Math.min(GH - 2, Math.floor(y));
  const fx = x - i, fy = y - j;
  const a = g[j * GW + i], b = g[j * GW + i + 1], c = g[(j + 1) * GW + i], d = g[(j + 1) * GW + i + 1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function compassRose(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(59,39,22,0.8)';
  ctx.lineWidth = 3;
  for (const rr of [r, r * 0.92, r * 0.42]) {
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const l = i % 8 === 0 ? 0.12 : 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
    ctx.lineTo(Math.cos(a) * r * (0.92 - l), Math.sin(a) * r * (0.92 - l));
    ctx.stroke();
  }
  const point = (a: number, len: number, w: number, dark: boolean) => {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = dark ? 'rgba(59,39,22,0.85)' : 'rgba(176,130,74,0.55)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = dark ? 'rgba(176,130,74,0.55)' : 'rgba(59,39,22,0.85)';
    ctx.fill();
  };
  for (let k = 0; k < 8; k++) point((k / 8) * Math.PI * 2 + Math.PI / 8, r * 0.55, r * 0.07, k % 2 === 0);
  for (let k = 0; k < 4; k++) point((k / 4) * Math.PI * 2 - Math.PI / 2, r * 0.86, r * 0.11, k % 2 === 0);
  ctx.fillStyle = 'rgba(59,39,22,0.9)';
  ctx.font = `600 ${Math.round(r * 0.2)}px "Cormorant SC", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r * 1.08);
  ctx.restore();
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = x - total / 2;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i] + spacing;
  });
}

export async function drawMap(): Promise<HTMLCanvasElement> {
  await Promise.all([
    document.fonts.load('600 80px "Cormorant SC"'),
    document.fonts.load('italic 500 80px "Cormorant Garamond Variable"'),
  ]).catch(() => undefined);

  const { F, H } = sampleGrids();
  // hill shading from the elevation grid, lit from the north-west
  const S = new Float32Array(GW * GH);
  const cell = MAP_W / (GW - 1);
  for (let j = 1; j < GH - 1; j++) {
    for (let i = 1; i < GW - 1; i++) {
      const dx = (H[j * GW + i + 1] - H[j * GW + i - 1]) / (2 * cell);
      const dz = (H[(j + 1) * GW + i] - H[(j - 1) * GW + i]) / (2 * cell);
      const nx = -dx * 3.2, nz = -dz * 3.2, ny = 1;
      const l = Math.hypot(nx, ny, nz);
      S[j * GW + i] = ((nx * -0.6 + ny * 0.7 + nz * -0.4) / l - 0.7) * 1.6;
    }
  }

  // base colour, computed per pixel at half resolution
  const BW = TW / 2, BH = TH / 2;
  const base = document.createElement('canvas');
  base.width = BW;
  base.height = BH;
  const bctx = base.getContext('2d')!;
  const img = bctx.createImageData(BW, BH);
  const r = rng(9);
  for (let y = 0; y < BH; y++) {
    const v = y / (BH - 1);
    for (let x = 0; x < BW; x++) {
      const u = x / (BW - 1);
      const f = bilinear(F, u, v);
      const shade = bilinear(S, u, v);
      const h = bilinear(H, u, v);
      let R: number, G: number, B: number;
      if (f > COAST) {
        const t = Math.min(1, (h - 0.3) / 3.2);
        R = 214 - t * 30; G = 194 - t * 36; B = 150 - t * 40;
        const k = 1 + shade * 0.75;
        R *= k; G *= k; B *= k;
        if (f < COAST + 0.025) { R *= 0.9; G *= 0.87; B *= 0.82; }
      } else {
        // an ink-washed sea: pale shallows along the coast, darkening offshore
        const depth = Math.min(1, (COAST - f) / 0.3);
        const shallow = 1 - Math.min(1, depth / 0.14);
        R = 104 - depth * 34 + shallow * 46; G = 102 - depth * 30 + shallow * 40; B = 88 - depth * 22 + shallow * 30;
        // engraved horizontal wave hatching in the open sea
        // short, faint engraved dashes rather than continuous rules
        if (depth > 0.25 && y % 12 === 0 && Math.sin(x * 0.09 + y * 1.7) > 0.55 && Math.sin(x * 0.013 + y * 0.37) > -0.2) { R += 9; G += 8; B += 7; }
      }
      // paper: fibres, blotches, and burnt edges
      const grain = (r() - 0.5) * 10;
      const blot = Math.sin(u * 7.3 + Math.sin(v * 5.1) * 1.7) * Math.sin(v * 6.1 + Math.cos(u * 4.3)) * 7;
      const edge = Math.min(u, 1 - u, v * 1.45, (1 - v) * 1.45);
      const burn = 1 - 0.28 * Math.pow(1 - Math.min(1, edge / 0.08), 2);
      const i4 = (y * BW + x) * 4;
      img.data[i4] = Math.max(0, Math.min(255, (R + grain + blot) * burn));
      img.data[i4 + 1] = Math.max(0, Math.min(255, (G + grain + blot * 0.9) * burn));
      img.data[i4 + 2] = Math.max(0, Math.min(255, (B + grain * 0.8 + blot * 0.7) * burn));
      img.data[i4 + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);

  const canvas = document.createElement('canvas');
  canvas.width = TW;
  canvas.height = TH;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(base, 0, 0, TW, TH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // graticule and rhumb lines
  ctx.strokeStyle = 'rgba(90,64,38,0.16)';
  ctx.lineWidth = 2;
  for (let gx = -70; gx <= 70; gx += 10) { const [px] = toPx(gx, 0); ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, TH); ctx.stroke(); }
  for (let gz = -50; gz <= 50; gz += 10) { const [, py] = toPx(0, gz); ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(TW, py); ctx.stroke(); }
  const rose = toPx(60, 36);
  ctx.strokeStyle = 'rgba(90,64,38,0.11)';
  ctx.lineWidth = 1.6;
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(rose[0], rose[1]);
    ctx.lineTo(rose[0] + Math.cos(a) * TW, rose[1] + Math.sin(a) * TW);
    ctx.stroke();
  }

  // sea ripple lines, contours and the inked coast
  const ripples = new Path2D();
  [0.395, 0.365, 0.335].forEach((lv) => contour(F, lv, ripples));
  ctx.strokeStyle = 'rgba(226,210,172,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke(ripples);
  const contours = new Path2D();
  for (let lv = 0.75; lv < 5; lv += 0.32) contour(H, lv, contours);
  ctx.strokeStyle = 'rgba(104,76,46,0.38)';
  ctx.lineWidth = 1.7;
  ctx.stroke(contours);
  const coast = new Path2D();
  contour(F, COAST, coast);
  ctx.strokeStyle = 'rgba(52,34,19,0.92)';
  ctx.lineWidth = 4.5;
  ctx.stroke(coast);

  compassRose(ctx, rose[0], rose[1], 230);

  // engraved names
  ctx.fillStyle = 'rgba(52,34,19,0.88)';
  ctx.textBaseline = 'middle';
  const label = (text: string, x: number, z: number, size: number, spacing: number) => {
    ctx.font = `600 ${size}px "Cormorant SC", Georgia, serif`;
    const [px, py] = toPx(x, z);
    spaced(ctx, text, px, py, spacing);
  };
  const sea = (text: string, x: number, z: number, size: number) => {
    ctx.font = `italic 500 ${size}px "Cormorant Garamond Variable", Georgia, serif`;
    ctx.textAlign = 'center';
    const [px, py] = toPx(x, z);
    ctx.fillStyle = 'rgba(226,210,172,0.62)';
    ctx.fillText(text, px, py);
    ctx.fillStyle = 'rgba(52,34,19,0.88)';
  };
  label('MINDHUB', SITES.mindhub.x, SITES.mindhub.z + 18, 104, 28);
  label('S3CURA', SITES.s3cura.x + 20, SITES.s3cura.z - 2, 84, 24);
  label('THE FOUNDRY', SITES.foundry.x, SITES.foundry.z + 16, 90, 22);
  label('THE OBSERVATORY', SITES.observatory.x + 23, SITES.observatory.z + 4, 74, 18);
  sea('The Sea of Requests', -6, 10, 92);
  sea('Latency Straits', -14, -40, 70);
  sea('The Quiet Deep', 54, 22, 70);
  sea('Bay of Queues', 34, -30, 62);

  // cartouche
  const [cx, cy] = toPx(-60, 40);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(232,216,180,0.85)';
  ctx.strokeStyle = 'rgba(52,34,19,0.85)';
  ctx.lineWidth = 4;
  ctx.fillRect(-420, -150, 840, 300);
  ctx.strokeRect(-420, -150, 840, 300);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-400, -130, 800, 260);
  ctx.fillStyle = 'rgba(52,34,19,0.92)';
  ctx.font = `600 60px "Cormorant SC", Georgia, serif`;
  spaced(ctx, 'AN ATLAS OF SYSTEMS', 0, -36, 6);
  ctx.font = `italic 500 46px "Cormorant Garamond Variable", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('surveyed and built by Nijgururaj Ashtagi', 0, 34);
  ctx.font = `600 34px "Cormorant SC", Georgia, serif`;
  spaced(ctx, 'CHICAGO · MMXXVI', 0, 88, 8);
  ctx.restore();

  // double border with degree ticks
  ctx.strokeStyle = 'rgba(52,34,19,0.85)';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, TW - 72, TH - 72);
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 64, TW - 128, TH - 128);
  ctx.lineWidth = 2;
  for (let x = 64; x < TW - 64; x += 32) {
    const l = (x / 32) % 5 === 0 ? 22 : 10;
    ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x, 64 - l); ctx.moveTo(x, TH - 64); ctx.lineTo(x, TH - 64 + l); ctx.stroke();
  }
  for (let y = 64; y < TH - 64; y += 32) {
    const l = (y / 32) % 5 === 0 ? 22 : 10;
    ctx.beginPath(); ctx.moveTo(64, y); ctx.lineTo(64 - l, y); ctx.moveTo(TW - 64, y); ctx.lineTo(TW - 64 + l, y); ctx.stroke();
  }
  return canvas;
}

/** A small tileable normal map of paper fibres. */
export function paperNormal(size = 512): HTMLCanvasElement {
  const r = rng(4);
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = r();
  // two passes of wrapped blur, then stretch horizontally into fibres
  const blur = (src: Float32Array, dx: number, dy: number) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let s = 0;
      for (let k = -2; k <= 2; k++) s += src[((y + k * dy + size) % size) * size + ((x + k * dx + size) % size)];
      out[y * size + x] = s / 5;
    }
    return out;
  };
  let g = blur(blur(h, 1, 0), 0, 1);
  g = blur(blur(g, 1, 0), 1, 0);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = g[y * size + ((x + 1) % size)] - g[y * size + ((x - 1 + size) % size)];
    const dy = g[((y + 1) % size) * size + x] - g[((y - 1 + size) % size) * size + x];
    const i4 = (y * size + x) * 4;
    img.data[i4] = 128 - dx * 900;
    img.data[i4 + 1] = 128 - dy * 900;
    img.data[i4 + 2] = 255;
    img.data[i4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Dark walnut for the table the map lies on. */
export function woodTexture(size = 1024): HTMLCanvasElement {
  const r = rng(12);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1a120c';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const y = r() * size;
    ctx.strokeStyle = `rgba(${60 + r() * 30},${38 + r() * 18},${22 + r() * 10},${0.15 + r() * 0.25})`;
    ctx.lineWidth = 1 + r() * 4;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 6 + Math.sin(x * 0.043 + i * 3) * 2);
    ctx.stroke();
  }
  return c;
}
