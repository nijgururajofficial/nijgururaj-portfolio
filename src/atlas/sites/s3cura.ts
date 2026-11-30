import { Group, Mesh, TorusGeometry, Vector3, CylinderGeometry, SphereGeometry, MeshBasicMaterial, AdditiveBlending } from 'three';
import { HexField, Timeline, Embers, lathe, cyl, pipe, rivets, beam, clamp01 } from '../kit';
import { SITES, LIGHTHOUSES, elevation } from '../world';
import type { Site, SiteCtx } from './types';

/**
 * S3CURA, the watchtowers. Five lighthouses (the edge cameras) rise around the isle and sweep
 * their beams; video runs home through copper conduits to a relay keep with a turning queue,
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

  // lighthouses on the coast, each with a lantern and a sweeping beam
  const lanterns: { cage: Group; beam: Mesh; phase: number; out: number }[] = [];
  const conduits: ReturnType<typeof pipe>['curve'][] = [];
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
    const cage = new Group();
    cage.position.y = 4.0;
    cage.add(new Mesh(new CylinderGeometry(0.24, 0.24, 0.5, 16), mats.lamp));
    const roof = lathe([[0, 0], [0.46, 0], [0, 0.55]], mats.copper, 24);
    roof.position.y = 0.3;
    cage.add(roof);
    const b = beam(9, 1.6, 0xffc98a, 0.32);
    b.position.y = 0.05;
    cage.add(b);
    t.add(cage);
    group.add(t);
    tl.rise(t, 0.2 + k * 0.07, 0.48 + k * 0.07, 5.2);
    tl.add(0.78, 0.92, (v) => ((b.material as unknown as { uniforms: { uStrength: { value: number } } }).uniforms.uStrength.value = v * 0.24));
    lanterns.push({ cage, beam: b, phase: k * 1.3, out: Math.atan2(lx, lz) });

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
    tags: [
      { label: 'Edge cameras · RTSP', at: new Vector3(LIGHTHOUSES[1].x - s.x, 5.6, LIGHTHOUSES[1].z - s.z) },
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
      // each camera watches its own stretch of sea, panning across it
      lanterns.forEach((l) => (l.cage.rotation.y = l.out + Math.sin(time * 0.45 + l.phase) * 1.05));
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
