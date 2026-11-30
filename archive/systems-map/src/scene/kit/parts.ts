import {
  Group, Mesh, InstancedMesh, Object3D, TorusGeometry, BoxGeometry, LatheGeometry, Vector2, Vector3,
  CylinderGeometry, type Material,
} from 'three';
import { clamp01 } from '../../lib/rng';

/** A torus in the XY plane, optionally flattened into a band, with engraved ticks. */
export function ring(o: {
  radius: number; tube: number; mat: Material; flatten?: number;
  ticks?: number; major?: number; tickLen?: number; majorLen?: number; tickW?: number; tickMat?: Material;
}): Group {
  const g = new Group();
  const band = new Mesh(new TorusGeometry(o.radius, o.tube, 10, Math.max(64, Math.round(o.radius * 18))), o.mat);
  band.scale.z = o.flatten ?? 1;
  g.add(band);
  if (o.ticks && o.tickMat) {
    const len = o.tickLen ?? 0.3, majorLen = o.majorLen ?? len * 1.8, w = o.tickW ?? 0.04;
    const geo = new BoxGeometry(w, 1, o.tube * 1.4);
    const im = new InstancedMesh(geo, o.tickMat, o.ticks);
    const d = new Object3D();
    for (let i = 0; i < o.ticks; i++) {
      const a = (i / o.ticks) * Math.PI * 2;
      const l = o.major && i % o.major === 0 ? majorLen : len;
      const r = o.radius - o.tube - l / 2 - 0.02;
      d.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      d.rotation.set(0, 0, a - Math.PI / 2);
      d.scale.set(1, l, 1);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    g.add(im);
  }
  return g;
}

/** Turned part from an [r, y] profile. */
export function lathe(profile: [number, number][], mat: Material, segments = 48): Mesh {
  return new Mesh(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments), mat);
}

export function cylinder(r: number, h: number, mat: Material, segments = 48): Mesh {
  const m = new Mesh(new CylinderGeometry(r, r, h, segments), mat);
  m.position.y = h / 2;
  return m;
}

export function box(w: number, h: number, d: number, mat: Material): Mesh {
  return new Mesh(new BoxGeometry(w, h, d), mat);
}

/** Point on a circle measured from the direction facing the camera (degrees). */
export function facing(az: number, offsetDeg: number, r: number, y = 0): Vector3 {
  const a = Math.atan2(Math.cos(az), Math.sin(az)) + (offsetDeg * Math.PI) / 180;
  return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
}

/* ---------- scroll-driven assembly ---------- */

export interface Part { obj: Object3D; baseY: number; depth: number; delay: number }

export const part = (obj: Object3D, depth: number, delay: number): Part => ({ obj, baseY: obj.position.y, depth, delay });

const easeOutBack = (t: number, s = 1.2) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;

/** Local progress of one part: starts at `delay`, takes `span` of the realm's assembly. */
export const localT = (a: number, delay: number, span = 0.4) => clamp01((a - delay) / span);

/** Parts rise out of the terrain with a slight overshoot. Pure function of a, so it runs backwards too. */
export function applyRise(parts: Part[], a: number, span = 0.4): void {
  for (const p of parts) {
    const t = localT(a, p.delay, span);
    p.obj.visible = t > 0.002;
    p.obj.position.y = p.baseY - p.depth * (1 - easeOutBack(t));
  }
}
