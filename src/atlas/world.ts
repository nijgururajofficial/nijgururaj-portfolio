import { valueNoise2D, smoothstep } from '../lib/rng';

/*
  The imagined archipelago. Everything about the land is a function of (x, z) in map units:
  a continent field (blobs + noise), elevation (gentle rise, ridged highlands), plateaus
  where each site sits, and a pit under each site that the mechanisms rise out of.
*/

export const MAP_W = 160;
export const MAP_D = 110;
export const SEA = 0;
export const COAST = 0.42;

export interface SiteSpot { id: string; x: number; z: number; h: number; plateau: number; pit: number }

export const SITES: Record<'mindhub' | 's3cura' | 'foundry' | 'observatory', SiteSpot> = {
  mindhub: { id: 'mindhub', x: -38, z: -14, h: 1.3, plateau: 12, pit: 8.4 },
  s3cura: { id: 's3cura', x: 6, z: -32, h: 0.9, plateau: 6.5, pit: 5.6 },
  foundry: { id: 'foundry', x: 33, z: 4, h: 1.2, plateau: 10.5, pit: 7.6 },
  observatory: { id: 'observatory', x: -6, z: 30, h: 3.0, plateau: 7.5, pit: 5.8 },
};

/** Lighthouse spots on the S3CURA isle (around its coast). */
export const LIGHTHOUSES = Array.from({ length: 5 }, (_, k) => {
  const a = -Math.PI / 2 + (k / 5) * Math.PI * 2 + 0.3;
  return { x: SITES.s3cura.x + Math.cos(a) * 10.5, z: SITES.s3cura.z + Math.sin(a) * 8.2 };
});

const BLOBS = [
  { x: -42, z: -10, r: 30, w: 1 },
  { x: -22, z: -30, r: 15, w: 0.6 },
  { x: -50, z: 20, r: 14, w: 0.55 },
  { x: 36, z: 4, r: 25, w: 1 },
  { x: 22, z: 26, r: 13, w: 0.6 },
  { x: 54, z: -22, r: 12, w: 0.5 },
  { x: 6, z: -32, r: 15, w: 1.05 },
  { x: -6, z: 30, r: 15, w: 1.05 },
  { x: 8, z: 14, r: 7, w: 0.5 },
];

const n1 = valueNoise2D(31);
const n2 = valueNoise2D(77);
const fbm = (x: number, z: number) => n1(x, z) * 0.55 + n1(x * 2.03 + 11, z * 2.03 - 7) * 0.28 + n1(x * 4.1 - 3, z * 4.1 + 17) * 0.17;
const ridged = (x: number, z: number) => {
  let s = 0, a = 0.55, f = 1;
  for (let i = 0; i < 3; i++) {
    s += a * (1 - Math.abs(n2(x * f, z * f) * 2 - 1)) ** 2;
    a *= 0.5;
    f *= 2.1;
  }
  return s;
};

export function field(x: number, z: number): number {
  let f = 0;
  for (const b of BLOBS) {
    const d2 = ((x - b.x) ** 2 + (z - b.z) ** 2) / (b.r * b.r);
    f += b.w * Math.exp(-d2);
  }
  f += (fbm(x * 0.045 + 5, z * 0.045 - 2) - 0.5) * 0.55 + (fbm(x * 0.14, z * 0.14) - 0.5) * 0.14;
  // lighthouses always stand on land
  for (const l of LIGHTHOUSES) f = Math.max(f, 0.62 * Math.exp(-((x - l.x) ** 2 + (z - l.z) ** 2) / 5));
  return f;
}

const obs = SITES.observatory;

/** Elevation in world units, without the site plateaus and pits. */
function rawElevation(x: number, z: number, f: number): number {
  const land = smoothstep(COAST - 0.02, COAST + 0.06, f);
  if (land <= 0) return SEA;
  const base = 0.35 + 0.85 * smoothstep(COAST + 0.06, 1.15, f);
  const highland = 0.35 + 1.5 * Math.exp(-((x - obs.x) ** 2 + (z - obs.z) ** 2) / 260);
  const ridge = ridged(x * 0.085, z * 0.085) * smoothstep(0.55, 1.05, f) * 1.7 * highland;
  return land * (base + ridge);
}

/** Elevation in world units. `pits` carves the hollows under each site (the printed map leaves them out). */
export function elevation(x: number, z: number, pits = true): number {
  const f = field(x, z);
  let h = rawElevation(x, z, f);
  for (const s of Object.values(SITES)) {
    const d = Math.hypot(x - s.x, z - s.z);
    const m = 1 - smoothstep(s.plateau, s.plateau * 1.6, d);
    h = h * (1 - m) + s.h * m;
    if (pits && d < s.pit + 0.6) h = h + (s.h - 2.2 - h) * smoothstep(s.pit + 0.6, s.pit, d);
  }
  for (const l of LIGHTHOUSES) {
    const d = Math.hypot(x - l.x, z - l.z);
    const m = 1 - smoothstep(1.6, 2.8, d);
    h = h * (1 - m) + 0.7 * m;
  }
  return h;
}

export const isLand = (x: number, z: number) => field(x, z) > COAST;
