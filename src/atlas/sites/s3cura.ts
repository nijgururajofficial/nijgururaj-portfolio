import {
  Group, Mesh, TorusGeometry, Vector3, CylinderGeometry, SphereGeometry, MeshBasicMaterial, AdditiveBlending, BoxGeometry,
  InstancedMesh, MeshStandardMaterial, Object3D, Color, type LineBasicMaterial, type ShaderMaterial,
} from 'three';
import { HexField, Timeline, Embers, lathe, cyl, pipe, rivets, beam, clamp01, ease, pawnGeometry, trackerFrame } from '../kit';
import { SITES, LIGHTHOUSES, elevation } from '../world';
import type { Site, SiteCtx } from './types';

/**
 * S3CURA, the watchtowers. Five camera towers rise around the isle. People walk the courtyard
 * as game pieces, each held in a tracker's frame, and every camera turns to follow the person
 * nearest to it. Video runs home through copper conduits to a relay keep with a turning queue,
 * a sync dome and a playback mast. Provisioning pulses out across the isle.
 */
export function buildS3cura({ mats, mapTex }: SiteCtx): Site {
  const s = SITES.s3cura;
  const group = new Group();
  group.position.set(s.x, s.h, s.z);
  const tl = new Timeline();

  const field = new HexField(s.x, s.z, -0.17, s.pit + 0.7, mapTex, mats.tile);
  group.add(field.group);
  tl.add(0, 0.4, (k) => field.apply(k), (x) => x);

  // relay keep with a stack of turning queue discs
  const relay = new Group();
  relay.add(lathe([[0, 0], [1.9, 0], [1.9, 0.3], [1.6, 0.42], [1.5, 2.6], [1.72, 2.75], [1.72, 2.95], [0, 2.95]], mats.iron, 48));
  relay.add(rivets(1.66, 2.85, 20, mats.gold, 0.05));
  group.add(relay);
  tl.rise(relay, 0.3, 0.55, 5.3, 0.5);
  const discs = Array.from({ length: 5 }, (_, i) => {
    const d = new Mesh(new CylinderGeometry(1.25 - i * 0.12, 1.25 - i * 0.12, 0.16, 40), i % 2 ? mats.copper : mats.brass);
    d.position.y = 3.15 + i * 0.3;
    d.castShadow = true;
    relay.add(d);
    tl.grow(d, 0.52 + i * 0.03, 0.62 + i * 0.03);
    return d;
  });

  // sync dome (DynamoDB) and playback mast (WebRTC / HLS)
  const dome = new Group();
  dome.position.set(-3.0, 0, 1.6);
  dome.add(cyl(1.05, 0.5, mats.ironDark, 32));
  const cap = new Mesh(new SphereGeometry(1.0, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mats.brass);
  cap.position.y = 0.5;
  cap.castShadow = true;
  dome.add(cap, rivets(1.0, 0.52, 16, mats.gold, 0.045));
  group.add(dome);
  tl.rise(dome, 0.42, 0.62, 3.2);

  const mast = new Group();
  mast.position.set(2.9, 0, 1.9);
  mast.add(cyl(0.18, 4.6, mats.iron, 12, 0.08));
  const pulses = [0, 1, 2].map(() => {
    const p = new Mesh(new TorusGeometry(0.5, 0.03, 6, 48), new MeshBasicMaterial({ color: 0xffb36b, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    p.rotation.x = Math.PI / 2;
    p.position.y = 4.5;
    mast.add(p);
    return p;
  });
  const tip = new Mesh(new SphereGeometry(0.16, 16, 12), mats.lamp);
  tip.position.y = 4.7;
  mast.add(tip);
  group.add(mast);
  tl.rise(mast, 0.5, 0.7, 6.5);

  // camera towers on the coast: a stone tower, and on top a camera that pans and tilts to follow someone
  const cams: { tower: Group; pan: Group; tilt: Group; cone: Mesh; led: Mesh; at: Vector3; target: number; retarget: number }[] = [];
  const conduits: ReturnType<typeof pipe>['curve'][] = [];
  const ledMat = new MeshStandardMaterial({ color: 0xff5038, emissive: new Color(0xff2a14), emissiveIntensity: 4 });
  LIGHTHOUSES.forEach((l, k) => {
    const lx = l.x - s.x, lz = l.z - s.z;
    const ground = elevation(l.x, l.z) - s.h;
    const t = new Group();
    t.position.set(lx, ground, lz);
    t.add(lathe([[0, 0], [0.85, 0], [0.85, 0.25], [0.62, 0.4], [0.42, 3.6], [0.66, 3.7], [0.66, 3.85], [0.38, 3.9], [0.38, 4.0], [0, 4.0]], mats.stone, 32));
    for (const y of [1.2, 2.4]) {
      const band = new Mesh(new TorusGeometry(0.58 - y * 0.05, 0.05, 8, 40), mats.ironDark);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      t.add(band);
    }
    const pan = new Group();
    pan.position.y = 4.0;
    pan.scale.setScalar(1.55);
    pan.rotation.y = Math.atan2(lx, lz);
    pan.add(cyl(0.1, 0.34, mats.iron, 12));
    const tilt = new Group();
    tilt.position.y = 0.42;
    const body = new Mesh(new BoxGeometry(0.44, 0.38, 0.95), mats.ironDark);
    body.position.z = 0.12;
    const hood = new Mesh(new BoxGeometry(0.54, 0.05, 1.16), mats.brassWorn);
    hood.position.set(0, 0.23, 0.2);
    const rim = new Mesh(new CylinderGeometry(0.16, 0.16, 0.14, 20).rotateX(Math.PI / 2), mats.brass);
    rim.position.z = 0.64;
    const lens = new Mesh(new SphereGeometry(0.12, 16, 10), mats.obsidian);
    lens.position.z = 0.68;
    const led = new Mesh(new SphereGeometry(0.045, 8, 6), ledMat);
    led.position.set(0.15, 0.12, 0.62);
    const cone = beam(1, 0.42, 0xffc98a, 0);
    cone.position.z = 0.72;
    cone.scale.z = 0.05;
    cone.visible = false;
    tilt.add(body, hood, rim, lens, led, cone);
    pan.add(tilt);
    t.add(pan);
    group.add(t);
    tl.rise(t, 0.2 + k * 0.07, 0.48 + k * 0.07, 5.2);
    cams.push({ tower: t, pan, tilt, cone, led, at: new Vector3(lx, ground + 4.0 + 0.42 * 1.55, lz), target: k, retarget: 0 });

    // conduit from the tower base home to the relay, hugging the ground
    const pts: Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const x = lx * (1 - u) + Math.cos(Math.atan2(lz, lx)) * 1.9 * u;
      const z = lz * (1 - u) + Math.sin(Math.atan2(lz, lx)) * 1.9 * u;
      pts.push(new Vector3(x, Math.max(elevation(s.x + x, s.z + z) - s.h, u > 0.6 ? 0.08 : -9) + 0.12, z));
    }
    const c = pipe(pts, 0.07, mats.copper);
    group.add(c.mesh);
    tl.add(0.6 + k * 0.02, 0.74 + k * 0.02, (v) => (c.mesh.visible = v > 0.5));
    conduits.push(c.curve);
  });

  // people walking the courtyard, each inside a tracker's frame
  const N = 8;
  const FLOOR = 0.04;
  const walkers = Array.from({ length: N }, (_, i) => ({
    a0: (i / N) * Math.PI * 2 + 0.3, w: (i % 2 ? 1 : -1) * (0.1 + (i % 3) * 0.035), r0: 5.1, phase: i * 2.1,
    pos: new Vector3(), scale: 0,
  }));
  const walkerMesh = new InstancedMesh(pawnGeometry(), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.04 }), N);
  walkers.forEach((_, i) => walkerMesh.setColorAt(i, new Color(i % 3 === 2 ? 0x3a2a1e : 0xece2cc)));
  walkerMesh.castShadow = walkerMesh.receiveShadow = true;
  group.add(walkerMesh);
  const frames = walkers.map(() => {
    const f = trackerFrame(0.8, 1.25, 0.8, 0xff9a52);
    f.visible = false;
    group.add(f);
    return f;
  });
  const wd = new Object3D();
  const walk = (time: number) => {
    walkers.forEach((p, i) => {
      const a = p.a0 + time * p.w;
      const r = p.r0 + Math.sin(time * 0.32 + p.phase) * 0.45;
      p.pos.set(Math.cos(a) * r, FLOOR, Math.sin(a) * r);
      const sc = Math.max(0.0001, p.scale) * 1.05;
      wd.position.copy(p.pos);
      wd.position.y += Math.abs(Math.sin(time * 5 + p.phase)) * 0.04;
      wd.scale.setScalar(sc);
      wd.updateMatrix();
      walkerMesh.setMatrixAt(i, wd.matrix);
      frames[i].position.copy(p.pos);
      frames[i].position.y -= 0.04;
    });
    walkerMesh.instanceMatrix.needsUpdate = true;
  };
  tl.add(0.68, 0.9, (k) => {
    walkers.forEach((p, i) => (p.scale = ease.back(clamp01((k - (i / N) * 0.5) / 0.5))));
    walk(0);
  }, (x) => x);
  let lastTime = 0;

  const video = new Embers(conduits, 6, 0xffa25c, 0.4, 0.16);
  group.add(video.points);

  // provisioning: a ring that sweeps out across the isle
  const ota = new Mesh(new TorusGeometry(1, 0.035, 6, 96), new MeshBasicMaterial({ color: 0xffc58a, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  ota.rotation.x = Math.PI / 2;
  ota.position.y = 0.3;
  group.add(ota);

  let built = 0;
  return {
    group,
    links: [{ href: '/work/s3cura.html', label: 'S3CURA case study', parts: [relay, dome, mast, ...cams.map((c) => c.tower)] }],
    tags: [
      { label: 'Edge cameras · RTSP', at: new Vector3(LIGHTHOUSES[1].x - s.x, 6.0, LIGHTHOUSES[1].z - s.z) },
      { label: 'Tracked on camera', at: new Vector3(0, 1.8, -5.3), small: true },
      { label: 'Relay · SQS queue', at: new Vector3(0, 5.0, 0) },
      { label: 'Sync · DynamoDB', at: new Vector3(-3.0, 2.2, 1.6) },
      { label: 'Playback · WebRTC & HLS', at: new Vector3(2.9, 5.4, 1.9) },
    ],
    assemble(t) {
      built = clamp01((t - 0.85) / 0.15);
      tl.apply(t);
    },
    update(time, b) {
      const k = Math.min(b, built);
      discs.forEach((d, i) => (d.rotation.y = time * (0.4 + i * 0.25) * (i % 2 ? -1 : 1) * k));
      const dt = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      if (built > 0) walk(time);
      // tracker frames brighten on the people a camera is following
      const watched = new Uint8Array(N);
      cams.forEach((c) => {
        if (time >= c.retarget) {
          let best = c.target, bd = Infinity;
          walkers.forEach((p, i) => { const dd = p.pos.distanceToSquared(c.at); if (dd < bd) { bd = dd; best = i; } });
          c.target = best;
          c.retarget = time + 2 + (c.at.x % 1);
        }
        watched[c.target] = 1;
        const p = walkers[c.target].pos;
        const dx = p.x - c.at.x, dz = p.z - c.at.z, dy = p.y + 0.55 - c.at.y;
        const hd = Math.hypot(dx, dz);
        const ease2 = 1 - Math.exp(-dt * 5);
        if (k > 0.01) {
          let dyaw = Math.atan2(dx, dz) - c.pan.rotation.y;
          dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
          c.pan.rotation.y += dyaw * ease2;
          c.tilt.rotation.x += (Math.atan2(-dy, hd) - c.tilt.rotation.x) * ease2;
        }
        // never squash the cone flat: a zero-length cone has no valid normals and poisons the frame
        c.cone.visible = k > 0.01;
        c.cone.scale.z = Math.max(0.05, (Math.hypot(hd, dy) - 0.72 * 1.55) / 1.55);
        (c.cone.material as ShaderMaterial).uniforms.uStrength.value = 0.55 * k;
        c.led.visible = k > 0.01 && Math.sin(time * 4 + c.at.z) > -0.3;
      });
      frames.forEach((f, i) => {
        f.visible = k > 0.01 && walkers[i].scale > 0.5;
        (f.material as LineBasicMaterial).opacity = (watched[i] ? 1 : 0.4) * k;
      });
      pulses.forEach((p, i) => {
        const u = ((time * 0.6 + i / 3) % 1);
        p.scale.setScalar(1 + u * 3.5);
        (p.material as MeshBasicMaterial).opacity = (1 - u) * 0.6 * k;
      });
      const o = (time / 5) % 1;
      ota.scale.setScalar(1.5 + o * 12);
      (ota.material as MeshBasicMaterial).opacity = (1 - o) * 0.55 * k;
      ota.visible = k > 0.01;
      video.update(time, k);
    },
  };
}
