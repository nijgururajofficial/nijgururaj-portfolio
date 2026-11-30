import { CatmullRomCurve3, Vector3, MathUtils, type PerspectiveCamera } from 'three';
import { LAYOUT, baseY, deg } from './realms/layout';
import type { Region } from '../ui/layout';
import type { Pose } from '../scroll/ScrollDirector';

interface Hold { pos: Vector3; target: Vector3; cx: number; cy: number }

const tmp = new Vector3();
const up = new Vector3(0, 1, 0);

/**
 * Camera path through the realms. Each hold pose is fitted to the free part of the
 * screen, the projection centre is shifted into that region with setViewOffset, and a
 * centripetal Catmull–Rom spline (with lifted midpoints) carries the camera between holds.
 */
export class CameraRig {
  private holds: Hold[] = [];
  private posCurve!: CatmullRomCurve3;
  private tgtCurve!: CatmullRomCurve3;
  fov = 34;
  /** Last applied pose, for the framing check. */
  distance = 0;

  layout(regions: Region[], vw: number, vh: number, portrait: boolean): void {
    this.fov = portrait ? 46 : 34;
    const fpx = vh / 2 / Math.tan(deg(this.fov) / 2);
    this.holds = LAYOUT.map((e, i) => {
      const r = regions[i];
      const fw = Math.max(80, r.x1 - r.x0), fh = Math.max(80, r.y1 - r.y0);
      // fit the diagram's half-width and half-height into the free region, whichever is tighter
      const [rx, ry] = e.ext;
      const d = Math.max((rx * fpx) / (0.5 * fw * 0.92), (ry * fpx) / (0.5 * fh * 0.92));
      const target = new Vector3(e.x, baseY(e) + e.lookY, e.z);
      const az = deg(e.az), el = deg(e.el);
      const dir = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      return { pos: target.clone().addScaledVector(dir, d), target, cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2 };
    });

    const pts: Vector3[] = [], tgts: Vector3[] = [];
    this.holds.forEach((h, i) => {
      pts.push(h.pos);
      tgts.push(h.target);
      const next = this.holds[i + 1];
      if (next) {
        const lift = h.pos.distanceTo(next.pos) * 0.18 + 3;
        pts.push(h.pos.clone().lerp(next.pos, 0.5).addScaledVector(up, lift));
        tgts.push(h.target.clone().lerp(next.target, 0.5));
      }
    });
    this.posCurve = new CatmullRomCurve3(pts, false, 'centripetal');
    this.tgtCurve = new CatmullRomCurve3(tgts, false, 'centripetal');
  }

  hold(i: number): Hold {
    return this.holds[i];
  }

  apply(camera: PerspectiveCamera, pose: Pose, vw: number, vh: number, drift: number, parallax: { x: number; y: number }, weight: number): void {
    const n = this.holds.length;
    const t = Math.min(1, (pose.i + pose.f) / (n - 1));
    const pos = this.posCurve.getPoint(t, camera.position);
    const target = this.tgtCurve.getPoint(t, tmp);

    // a slow orbit and a touch of pointer parallax while a realm is held
    const yaw = (Math.sin(drift * 0.13) * 0.6 + parallax.x * 1.5) * weight;
    const pitch = parallax.y * 1.0 * weight;
    if (yaw || pitch) {
      const off = pos.clone().sub(target);
      off.applyAxisAngle(up, deg(yaw));
      const side = new Vector3().crossVectors(off, up).normalize();
      off.applyAxisAngle(side, deg(pitch));
      pos.copy(target).add(off);
    }
    camera.position.copy(pos);
    camera.lookAt(target);
    this.distance = pos.distanceTo(target);

    const a = this.holds[pose.i], b = this.holds[Math.min(n - 1, pose.i + 1)];
    const cx = MathUtils.lerp(a.cx, b.cx, pose.f), cy = MathUtils.lerp(a.cy, b.cy, pose.f);
    if (camera.fov !== this.fov) camera.fov = this.fov;
    camera.aspect = vw / vh;
    camera.setViewOffset(vw, vh, vw / 2 - cx, vh / 2 - cy, vw, vh);
  }
}
