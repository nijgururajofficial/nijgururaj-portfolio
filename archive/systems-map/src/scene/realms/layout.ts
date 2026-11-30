/**
 * Where each realm's board sits on the floor and how the camera frames it.
 * Every diagram flows left to right along its board's X axis, and every camera looks from
 * the +Z side (az near 0), so flows read left to right on screen in every realm.
 * az: camera direction around the focus (degrees, 0 = +Z); el: elevation (degrees).
 * ext: the diagram's half-width and on-screen half-height in world units, used to fit the camera
 * and to size the box beside the card (wide, flat diagrams get a wide box).
 */
export const BOARD_TOP = 0.3;

export const LAYOUT = [
  { id: 'overview', x: 0, z: 0, board: [16, 12], az: 16, el: 26, ext: [6.4, 4.8], lookY: 3.0 },
  { id: 'mindhub', x: -34, z: -22, board: [23, 14], az: 10, el: 36, ext: [10.4, 4.8], lookY: 1.2 },
  { id: 's3cura', x: 4, z: -46, board: [23, 13], az: 12, el: 36, ext: [11.0, 4.6], lookY: 1.0 },
  { id: 'systems', x: 42, z: -18, board: [25, 13], az: 8, el: 38, ext: [12.2, 4.4], lookY: 1.0 },
  { id: 'explorations', x: 28, z: 22, board: [19, 11], az: 10, el: 26, ext: [8.8, 4.2], lookY: 1.8 },
  { id: 'map', x: 4, z: -12, board: null, az: 6, el: 58, ext: [44, 30], lookY: 0 },
] as const;

export type LayoutEntry = (typeof LAYOUT)[number];

export const baseY = (e: LayoutEntry) => (e.board ? BOARD_TOP : 0);
export const deg = (d: number) => (d * Math.PI) / 180;
