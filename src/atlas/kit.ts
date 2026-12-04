import {
  Shape, Path, ExtrudeGeometry, ShapeGeometry, Mesh, Group, InstancedMesh, InstancedBufferAttribute, Object3D,
  Matrix4, Quaternion, Vector3, LatheGeometry, Vector2, CatmullRomCurve3, TubeGeometry, SphereGeometry,
  CylinderGeometry, ConeGeometry, ShaderMaterial, AdditiveBlending, Color, BufferGeometry, Float32BufferAttribute,
  Points, CanvasTexture, PointsMaterial, MeshStandardMaterial, DoubleSide, LineSegments, LineBasicMaterial,
  type Material, type Texture, type Curve,
} from 'three';
import { MAP_W, MAP_D } from './world';

/* ---------- easing and a scrubbable timeline ---------- */

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ease = {
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  back: (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2),
};

/** Tracks that are pure functions of one progress value, so scrubbing backwards just works. */
export class Timeline {
  private tracks: ((t: number) => void)[] = [];
  add(t0: number, t1: number, fn: (k: number) => void, e: (t: number) => number = ease.inOut): this {
    this.tracks.push((t) => fn(e(clamp01((t - t0) / (t1 - t0)))));
    return this;
  }
  /** Rises an object from below (and optionally turns it, like a part unscrewing upward). */
  rise(obj: Object3D, t0: number, t1: number, depth: number, turns = 0): this {
    const y = obj.position.y, ry = obj.rotation.y;
    return this.add(t0, t1, (k) => {
      obj.position.y = y - depth * (1 - k);
      obj.rotation.y = ry + turns * Math.PI * 2 * (1 - k);
      obj.visible = k > 0.001;
    }, ease.out);
  }
  grow(obj: Object3D, t0: number, t1: number, axis: 'x' | 'y' | 'z' | 'all' = 'all'): this {
    const s = obj.scale.clone();
    return this.add(t0, t1, (k) => {
      const v = Math.max(0.0001, k);
      if (axis === 'all') obj.scale.set(s.x * v, s.y * v, s.z * v);
      else obj.scale[axis] = s[axis] * v;
      obj.visible = k > 0.001;
    }, ease.back);
  }
  apply(t: number): void {
    for (const f of this.tracks) f(t);
  }
}

/* ---------- hex tiles that lift out of the map and flip to brass ---------- */

/**
 * A field of hexagonal tiles covering a site. Their tops print the same map as the terrain
 * (UVs from world position), so at rest they are invisible. On assembly they lift, flip over
 * in a ripple from the centre, and settle as a brass floor.
 */
export class HexField {
  readonly group = new Group();
  private caps: InstancedMesh;
  private bodies: InstancedMesh;
  private tiles: { x: number; z: number; d: number; axis: Vector3 }[] = [];
  private dummy = new Object3D();
  private m4 = new Matrix4();
  private q = new Quaternion();
  private y: number;

  /** Tiles are placed around the local origin; (worldX, worldZ) is where that origin sits on the map. */
  constructor(worldX: number, worldZ: number, y: number, radius: number, mapTex: Texture, brass: Material, size = 0.92) {
    this.y = y;
    const hex = new Shape();
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + (k * Math.PI) / 3;
      const px = Math.cos(a) * size, py = Math.sin(a) * size;
      if (k === 0) hex.moveTo(px, py); else hex.lineTo(px, py);
    }
    const capGeo = new ShapeGeometry(hex).rotateX(-Math.PI / 2);
    const uv = capGeo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / MAP_W, uv.getY(i) / MAP_D);
    // the brass body's top face is at 0.19: keep the printed cap clear of it, or from the
    // overview the two fight for the same depth and brass flickers through the map
    capGeo.translate(0, 0.215, 0);
    const bodyGeo = new ExtrudeGeometry(hex, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 })
      .rotateX(-Math.PI / 2);

    const step = size * Math.sqrt(3) + 0.05;
    const cells: [number, number][] = [];
    const n = Math.ceil(radius / step) + 1;
    for (let q = -n; q <= n; q++) for (let r = -n; r <= n; r++) {
      const x = step * (q + r / 2), z = step * (r * Math.sqrt(3) / 2);
      if (Math.hypot(x, z) <= radius) cells.push([x, z]);
    }
    const offsets = new Float32Array(cells.length * 2);
    cells.forEach(([x, z], i) => {
      offsets[i * 2] = (worldX + x) / MAP_W + 0.5;
      offsets[i * 2 + 1] = 0.5 - (worldZ + z) / MAP_D;
      const d = Math.hypot(x, z) / radius;
      const axis = new Vector3(-z, 0, x).normalize();
      if (!Number.isFinite(axis.x)) axis.set(1, 0, 0);
      this.tiles.push({ x, z, d, axis });
    });
    capGeo.setAttribute('aUvOffset', new InstancedBufferAttribute(offsets, 2));

    // ...and nudge it towards the camera in the depth test too, which holds at grazing angles
    const capMat = new MeshStandardMaterial({
      map: mapTex, roughness: 0.9, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    });
    capMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aUvOffset;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv += aUvOffset;');
    };
    this.caps = new InstancedMesh(capGeo, capMat, cells.length);
    this.bodies = new InstancedMesh(bodyGeo, brass, cells.length);
    this.caps.castShadow = this.bodies.castShadow = true;
    this.caps.receiveShadow = this.bodies.receiveShadow = true;
    this.group.add(this.caps, this.bodies);
    this.apply(0);
  }

  /** t: 0 = closed map, 1 = flipped brass floor. */
  apply(t: number): void {
    this.tiles.forEach((tile, i) => {
      const t0 = tile.d * 0.55;
      const k = ease.inOut(clamp01((t - t0) / 0.45));
      const lift = Math.sin(k * Math.PI) * (1.1 + (1 - tile.d) * 0.8);
      this.q.setFromAxisAngle(tile.axis, k * Math.PI);
      this.dummy.position.set(tile.x, this.y + lift + (k > 0.5 ? 0.2 : 0), tile.z);
      this.dummy.quaternion.copy(this.q);
      this.dummy.updateMatrix();
      this.m4.copy(this.dummy.matrix);
      this.caps.setMatrixAt(i, this.m4);
      this.bodies.setMatrixAt(i, this.m4);
    });
    this.caps.instanceMatrix.needsUpdate = true;
    this.bodies.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- gears ---------- */

export interface GearSpec { teeth: number; module: number; thickness: number; spokes?: number }
export const pitchRadius = (s: GearSpec) => (s.module * s.teeth) / 2;

const gearCache = new Map<string, BufferGeometry>();
export function gearGeometry(s: GearSpec): BufferGeometry {
  const key = `${s.teeth}|${s.module}|${s.thickness}|${s.spokes ?? 0}`;
  const hit = gearCache.get(key);
  if (hit) return hit;
  const rp = pitchRadius(s), ro = rp + s.module, rr = rp - s.module * 1.25;
  const step = (Math.PI * 2) / s.teeth;
  const shape = new Shape();
  const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
  for (let i = 0; i < s.teeth; i++) {
    const c = i * step;
    [at(rr, c - 0.5 * step), at(rr, c - 0.3 * step), at(ro, c - 0.13 * step), at(ro, c + 0.13 * step), at(rr, c + 0.3 * step)]
      .forEach(([x, y], k) => (i === 0 && k === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  }
  shape.closePath();
  const hole = rp * 0.14;
  const hub = new Path();
  hub.absarc(0, 0, hole, 0, Math.PI * 2, true);
  shape.holes.push(hub);
  const spokes = s.spokes ?? 0;
  const rin = hole * 2.2, rout = rr * 0.8;
  if (spokes > 2 && rout - rin > s.module * 2) {
    const half = (Math.PI / spokes) * 0.36;
    for (let k = 0; k < spokes; k++) {
      const a0 = (k * Math.PI * 2) / spokes + half, a1 = ((k + 1) * Math.PI * 2) / spokes - half;
      const w = new Path();
      w.moveTo(Math.cos(a0) * rin, Math.sin(a0) * rin);
      w.absarc(0, 0, rout, a0, a1, false);
      w.lineTo(Math.cos(a1) * rin, Math.sin(a1) * rin);
      w.absarc(0, 0, rin, a1, a0, true);
      shape.holes.push(w);
    }
  }
  const geo = new ExtrudeGeometry(shape, { depth: s.thickness, bevelEnabled: true, bevelThickness: Math.min(0.05, s.thickness * 0.2), bevelSize: Math.min(0.04, s.module * 0.2), bevelSegments: 2, curveSegments: 10 });
  geo.translate(0, 0, -s.thickness / 2);
  geo.rotateX(-Math.PI / 2); // lie flat; spins about Y
  gearCache.set(key, geo);
  return geo;
}

/** A flat gear train in the XZ plane. Children mesh with their parent: θ₂ = α + π − π/N₂ + (N₁/N₂)(α − θ₁). */
export class GearTrain {
  readonly group = new Group();
  private gears: { mesh: Mesh; spec: GearSpec; parent: number; alpha: number; theta: number }[] = [];
  add(spec: GearSpec, mat: Material, parent = -1, alpha = 0, y = 0): Mesh {
    const mesh = new Mesh(gearGeometry(spec), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    if (parent >= 0) {
      const p = this.gears[parent];
      const d = pitchRadius(p.spec) + pitchRadius(spec);
      mesh.position.set(p.mesh.position.x + Math.cos(alpha) * d, y, p.mesh.position.z - Math.sin(alpha) * d);
    } else mesh.position.y = y;
    this.group.add(mesh);
    this.gears.push({ mesh, spec, parent, alpha, theta: 0 });
    return mesh;
  }
  update(theta: number): void {
    for (const g of this.gears) {
      if (g.parent < 0) g.theta = theta;
      else {
        const p = this.gears[g.parent];
        g.theta = g.alpha + Math.PI - Math.PI / g.spec.teeth + (p.spec.teeth / g.spec.teeth) * (g.alpha - p.theta);
      }
      g.mesh.rotation.y = g.theta;
    }
  }
  get meshes(): Mesh[] { return this.gears.map((g) => g.mesh); }
}

/* ---------- turned parts, pipes, rivets ---------- */

export function lathe(profile: [number, number][], mat: Material, segments = 48): Mesh {
  const m = new Mesh(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function cyl(r: number, h: number, mat: Material, segments = 40, rTop = r): Mesh {
  const m = new Mesh(new CylinderGeometry(rTop, r, h, segments), mat);
  m.position.y = h / 2;
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function pipe(points: Vector3[], radius: number, mat: Material): { mesh: Mesh; curve: CatmullRomCurve3 } {
  const curve = new CatmullRomCurve3(points, false, 'centripetal');
  const mesh = new Mesh(new TubeGeometry(curve, Math.max(24, points.length * 16), radius, 10, false), mat);
  mesh.castShadow = true;
  return { mesh, curve };
}

export function rivets(radius: number, y: number, count: number, mat: Material, size = 0.06): InstancedMesh {
  const im = new InstancedMesh(new SphereGeometry(size, 8, 6), mat, count);
  const d = new Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    d.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
    d.updateMatrix();
    im.setMatrixAt(i, d.matrix);
  }
  return im;
}

/* ---------- light: beams and embers ---------- */

/** A soft cone of light pointing along +Z from its origin. */
export function beam(length: number, radius: number, color: number, strength = 0.5): Mesh {
  const geo = new ConeGeometry(radius, length, 32, 1, true).translate(0, -length / 2, 0).rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { uColor: { value: new Color(color) }, uLen: { value: length }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      varying float vZ; varying vec3 vN; varying vec3 vV;
      void main() {
        vZ = position.z;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalMatrix * normal;
        vN = n / max(length(n), 1e-5);
        vV = -mv.xyz / max(length(mv.xyz), 1e-5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uLen, uStrength;
      varying float vZ; varying vec3 vN; varying vec3 vV;
      void main() {
        float along = 1.0 - clamp(vZ / uLen, 0.0, 1.0);
        float rim = pow(clamp(abs(dot(vN, vV)), 0.0, 1.0), 1.5);
        vec3 c = uColor * along * along * rim * uStrength;
        // an additive glow must never write NaN or negative light into the frame
        gl_FragColor = vec4(any(isnan(c)) ? vec3(0.0) : max(c, 0.0), 1.0);
      }`,
  });
  return new Mesh(geo, mat);
}

let spriteTex: Texture | null = null;
function sprite(): Texture {
  if (spriteTex) return spriteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,220,170,0.6)');
  grd.addColorStop(1, 'rgba(255,160,80,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  spriteTex = new CanvasTexture(c);
  return spriteTex;
}

/** Glowing sparks that travel along curves: data on the move. */
export class Embers {
  readonly points: Points;
  private curves: CatmullRomCurve3[];
  private seeds: Float32Array;
  private pos: Float32Array;
  private speed: number;
  private reverse: boolean;
  private tmp = new Vector3();

  constructor(curves: CatmullRomCurve3[], perCurve: number, color: number, size = 0.35, speed = 0.18, reverse = false) {
    this.curves = curves;
    this.speed = speed;
    this.reverse = reverse;
    const n = curves.length * perCurve;
    this.seeds = new Float32Array(n);
    for (let i = 0; i < n; i++) this.seeds[i] = (i % perCurve) / perCurve + Math.random() * 0.05;
    this.pos = new Float32Array(n * 3);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    const mat = new PointsMaterial({ map: sprite(), color, size, transparent: true, depthWrite: false, blending: AdditiveBlending, sizeAttenuation: true });
    this.points = new Points(geo, mat);
    this.points.frustumCulled = false;
  }

  update(time: number, intensity: number): void {
    const per = this.seeds.length / this.curves.length;
    for (let i = 0; i < this.seeds.length; i++) {
      const c = this.curves[Math.floor(i / per)];
      let u = (((this.seeds[i] + time * this.speed) % 1) + 1) % 1;
      if (this.reverse) u = 1 - u;
      c.getPointAt(u, this.tmp);
      this.pos[i * 3] = this.tmp.x;
      this.pos[i * 3 + 1] = this.tmp.y + 0.05;
      this.pos[i * 3 + 2] = this.tmp.z;
    }
    this.points.geometry.getAttribute('position').needsUpdate = true;
    (this.points.material as PointsMaterial).opacity = intensity;
    this.points.visible = intensity > 0.01;
  }
}

/* ---------- people: game pieces standing on the map ---------- */

let pawnGeo: BufferGeometry | null = null;
/** A turned game piece about 0.92 units tall, standing on y = 0. */
export function pawnGeometry(): BufferGeometry {
  if (pawnGeo) return pawnGeo;
  const prof: [number, number][] = [
    [0, 0], [0.3, 0], [0.31, 0.05], [0.26, 0.1], [0.2, 0.14], [0.13, 0.44], [0.19, 0.5], [0.19, 0.55],
    [0.1, 0.58], [0.15, 0.64], [0.19, 0.72], [0.18, 0.8], [0.13, 0.87], [0.06, 0.91], [0, 0.92],
  ];
  pawnGeo = new LatheGeometry(prof.map(([r, y]) => new Vector2(r, y)), 22);
  return pawnGeo;
}

/** Corner brackets around a box standing on y = 0: the frame a tracker draws around a person. */
export function trackerFrame(w: number, h: number, d: number, color: number): LineSegments {
  const L = Math.min(w, h, d) * 0.3;
  const pts: number[] = [];
  for (const x of [-w / 2, w / 2]) for (const y of [0, h]) for (const z of [-d / 2, d / 2]) {
    const sx = -Math.sign(x), sy = y === 0 ? 1 : -1, sz = -Math.sign(z);
    pts.push(x, y, z, x + sx * L, y, z, x, y, z, x, y + sy * L, z, x, y, z, x, y, z + sz * L);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pts, 3));
  const m = new LineBasicMaterial({ color: new Color(color).multiplyScalar(2.2), transparent: true, depthWrite: false, blending: AdditiveBlending });
  const seg = new LineSegments(g, m);
  seg.frustumCulled = false;
  return seg;
}

/** A glowing thread that draws itself along a curve, head first (uHead 0 → 1), then fades (uFade). */
export function threadMesh(curve: Curve<Vector3>, radius: number, color: number): Mesh<TubeGeometry, ShaderMaterial> {
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uHead: { value: 0 }, uFade: { value: 1 }, uColor: { value: new Color(color) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uHead, uFade; uniform vec3 uColor; varying vec2 vUv;
      void main() {
        float x = vUv.x;
        if (x > uHead) discard;
        float trail = 0.3 + 0.7 * exp(-(uHead - x) * 8.0);
        float tip = 2.2 * exp(-pow((uHead - x) * 38.0, 2.0)) * step(uHead, 1.0);
        gl_FragColor = vec4(uColor * (trail + tip) * uFade, 1.0);
      }`,
  });
  const mesh = new Mesh(new TubeGeometry(curve, 64, radius, 6, false), mat);
  mesh.frustumCulled = false;
  return mesh;
}
