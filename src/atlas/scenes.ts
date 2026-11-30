import { Vector3 } from 'three';

/**
 * Camera choreography. Each chapter of the page has a start and an end pose (az/el in degrees
 * around a target, distance in world units). While a chapter is on screen the camera dollies
 * from start to end; between chapters it flies on a lifted arc.
 */
export interface Pose { az: number; el: number; dist: number; target: [number, number, number] }
export interface SceneCfg { id: string; site?: 'mindhub' | 's3cura' | 'foundry' | 'observatory'; start: Pose; end: Pose; frame: 'center' | 'left' }

export const SCENES: SceneCfg[] = [
  { id: 'prologue', frame: 'center', start: { az: 0, el: 70, dist: 205, target: [0, 0, 6] }, end: { az: 5, el: 57, dist: 165, target: [-6, 0, 2] } },
  { id: 'mindhub', site: 'mindhub', frame: 'left', start: { az: -34, el: 33, dist: 42, target: [-38, 3.6, -14] }, end: { az: 16, el: 23, dist: 33, target: [-38, 3.4, -14] } },
  { id: 's3cura', site: 's3cura', frame: 'left', start: { az: 24, el: 34, dist: 42, target: [6, 2.2, -32] }, end: { az: 58, el: 24, dist: 34, target: [6, 2.0, -32] } },
  { id: 'foundry', site: 'foundry', frame: 'left', start: { az: -26, el: 34, dist: 38, target: [33, 2.6, 4] }, end: { az: 16, el: 24, dist: 30, target: [33, 2.4, 4] } },
  { id: 'observatory', site: 'observatory', frame: 'left', start: { az: -28, el: 24, dist: 36, target: [-6, 5.4, 30] }, end: { az: 12, el: 15, dist: 28, target: [-6, 5.0, 30] } },
  { id: 'contact', frame: 'left', start: { az: -8, el: 48, dist: 150, target: [-2, 0, 2] }, end: { az: -16, el: 60, dist: 185, target: [0, 0, 2] } },
];

const rad = (d: number) => (d * Math.PI) / 180;

export function poseToCamera(p: Pose, out: Vector3): Vector3 {
  const az = rad(p.az), el = rad(p.el);
  return out.set(
    p.target[0] + p.dist * Math.sin(az) * Math.cos(el),
    p.target[1] + p.dist * Math.sin(el),
    p.target[2] + p.dist * Math.cos(az) * Math.cos(el),
  );
}

export function lerpPose(a: Pose, b: Pose, k: number): Pose {
  const l = (x: number, y: number) => x + (y - x) * k;
  return {
    az: l(a.az, b.az), el: l(a.el, b.el), dist: l(a.dist, b.dist),
    target: [l(a.target[0], b.target[0]), l(a.target[1], b.target[1]), l(a.target[2], b.target[2])],
  };
}
