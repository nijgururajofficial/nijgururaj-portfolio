import { MeshStandardMaterial, MeshPhysicalMaterial, Color } from 'three';

/** Brass, iron, copper and wood, tuned for a warm key light and a warm studio reflection. */
export function createMats() {
  return {
    brass: new MeshStandardMaterial({ color: 0xc39b5c, metalness: 1, roughness: 0.3 }),
    brassWorn: new MeshStandardMaterial({ color: 0x9c7a47, metalness: 1, roughness: 0.46 }),
    // the floor tiles: rough enough that a grazing camera never sees a mirror of the room
    tile: new MeshStandardMaterial({ color: 0x7a5d37, metalness: 0.9, roughness: 0.62 }),
    gold: new MeshStandardMaterial({ color: 0xd8b26e, metalness: 1, roughness: 0.22 }),
    iron: new MeshStandardMaterial({ color: 0x3a342e, metalness: 0.85, roughness: 0.48 }),
    ironDark: new MeshStandardMaterial({ color: 0x201c18, metalness: 0.75, roughness: 0.58 }),
    copper: new MeshStandardMaterial({ color: 0xb36a47, metalness: 1, roughness: 0.34 }),
    wood: new MeshStandardMaterial({ color: 0x5e3f27, metalness: 0, roughness: 0.72 }),
    stone: new MeshStandardMaterial({ color: 0xa89577, metalness: 0, roughness: 0.88 }),
    lamp: new MeshStandardMaterial({ color: 0xffe2b0, emissive: new Color(0xffb766), emissiveIntensity: 4, roughness: 0.4 }),
    ember: new MeshStandardMaterial({ color: 0xff9a52, emissive: new Color(0xff7a2e), emissiveIntensity: 5, roughness: 0.4 }),
    ice: new MeshStandardMaterial({ color: 0xbcd4ff, emissive: new Color(0x7fa6ff), emissiveIntensity: 3, roughness: 0.3 }),
    obsidian: new MeshPhysicalMaterial({ color: 0x020202, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.05 }),
    glass: new MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.18 }),
  };
}

export type Mats = ReturnType<typeof createMats>;
