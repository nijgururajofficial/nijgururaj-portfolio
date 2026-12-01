import type { Group, Object3D, Texture, Vector3 } from 'three';
import type { Mats } from '../materials';

export interface SiteCtx { mats: Mats; mapTex: Texture }

export interface Site {
  /** Positioned at the site's spot on the map; children use local coordinates (y = 0 is the plateau). */
  group: Group;
  /** Parts of the machine that open a case study when clicked. */
  links: { href: string; label: string; parts: Object3D[] }[];
  /** Map annotations, local to `group`. */
  tags: { label: string; at: Vector3; small?: boolean }[];
  /** 0 = flat map, 1 = fully assembled. A pure function of scroll. */
  assemble(t: number): void;
  /** Continuous motion; `built` (0–1) scales it so nothing spins before it exists. */
  update(time: number, built: number): void;
}
