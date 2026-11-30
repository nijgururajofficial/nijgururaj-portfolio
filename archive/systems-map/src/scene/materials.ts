import { MeshStandardMaterial, DoubleSide } from 'three';

/** Graphite + cobalt, the same values as src/styles/tokens.css. */
export const C = {
  ground: 0x0f1115,
  floor: 0x111419,
  board: 0x1a1d24,
  body: 0x2a303b,
  bodyAccent: 0x223566,
  store: 0x252b36,
  line: 0x5a6479,
  lineSoft: 0x363d4c,
  text: 0xe6e8ec,
  muted: 0x9aa1ad,
  accent: 0x4c7dff,
  signal: 0xff7a45,
  ink: 0x07080a,
} as const;

/** A few shared materials for parts that never highlight on their own. */
export function createMaterials() {
  return {
    ink: new MeshStandardMaterial({ color: C.ink, roughness: 0.95, metalness: 0.05 }),
    accentGlow: new MeshStandardMaterial({ color: C.accent, roughness: 0.4, metalness: 0.1, emissive: C.accent, emissiveIntensity: 0.9 }),
    signalGlow: new MeshStandardMaterial({ color: C.signal, roughness: 0.4, metalness: 0.1, emissive: C.signal, emissiveIntensity: 0.8 }),
    muted: new MeshStandardMaterial({ color: 0x4a5160, roughness: 0.6, metalness: 0.2 }),
    board: new MeshStandardMaterial({ color: C.board, roughness: 0.86, metalness: 0.05 }),
    glass: new MeshStandardMaterial({ color: C.accent, roughness: 0.5, metalness: 0, transparent: true, opacity: 0.1, side: DoubleSide, depthWrite: false }),
  };
}

export type Mats = ReturnType<typeof createMaterials>;
