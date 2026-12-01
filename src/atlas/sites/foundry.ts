import { Group, Mesh, TorusGeometry, Vector3, BoxGeometry, InstancedMesh, Object3D, CylinderGeometry, SphereGeometry } from 'three';
import { HexField, Timeline, Embers, GearTrain, lathe, cyl, pipe, rivets, gearGeometry, clamp01 } from '../kit';
import { SITES } from '../world';
import type { Site, SiteCtx } from './types';

/**
 * The Foundry: an archive tower for the enterprise RAG system (turning rings of shelves,
 * drawers of SQL rows sliding out, a lens that lights when an answer forms) and a mill for
 * the financial-news pipeline (a flywheel driving a gear train, a stamping press, and a
 * conveyor carrying extracted events away).
 */
export function buildFoundry({ mats, mapTex }: SiteCtx): Site {
  const s = SITES.foundry;
  const group = new Group();
  group.position.set(s.x, s.h, s.z);
  const tl = new Timeline();

  const field = new HexField(s.x, s.z, -0.17, s.pit + 0.7, mapTex, mats.tile);
  group.add(field.group);
  tl.add(0, 0.4, (k) => field.apply(k), (x) => x);

  /* ---------- the archive (RAG) ---------- */
  const archive = new Group();
  archive.position.set(-3.7, 0, -0.8);
  archive.add(lathe([[0, 0], [1.75, 0], [1.75, 0.3], [1.5, 0.4], [1.45, 4.2], [1.65, 4.35], [1.65, 4.5], [0, 4.5]], mats.wood, 48));
  archive.add(rivets(1.6, 4.42, 22, mats.gold, 0.05));
  const shelves = [0, 1, 2].map((i) => {
    const ring = new Group();
    ring.position.y = 0.9 + i * 1.15;
    const band = new Mesh(new TorusGeometry(1.58, 0.06, 8, 64), mats.brass);
    band.rotation.x = Math.PI / 2;
    ring.add(band);
    const books = new InstancedMesh(new BoxGeometry(0.09, 0.62, 0.3), i === 1 ? mats.copper : mats.brassWorn, 40);
    const d = new Object3D();
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      d.position.set(Math.cos(a) * 1.55, 0.36, Math.sin(a) * 1.55);
      d.rotation.y = -a;
      d.scale.y = 0.75 + ((k * 37) % 10) / 30;
      d.updateMatrix();
      books.setMatrixAt(k, d.matrix);
    }
    ring.add(books);
    archive.add(ring);
    return ring;
  });
  const drawers = [0, 1, 2].map((i) => {
    const dr = new Mesh(new BoxGeometry(0.9, 0.32, 0.7), mats.iron);
    dr.position.set(1.55, 1.0 + i * 1.15, 0);
    dr.castShadow = true;
    archive.add(dr);
    return dr;
  });
  const lens = new Mesh(new SphereGeometry(0.42, 24, 16), mats.lamp);
  lens.position.y = 5.05;
  const crown = lathe([[0, 0], [0.9, 0], [0.55, 0.45], [0.55, 0.6], [0, 0.6]], mats.brass, 32);
  crown.position.y = 4.5;
  archive.add(crown, lens);
  group.add(archive);
  tl.rise(archive, 0.3, 0.6, 7, 0.5);
  drawers.forEach((dr, i) => tl.add(0.72 + i * 0.04, 0.84 + i * 0.04, (k) => (dr.position.x = 1.55 + k * 0.7)));
  tl.grow(lens, 0.86, 0.96);

  /* ---------- the mill (signal pipeline) ---------- */
  const mill = new Group();
  mill.position.set(2.6, 0, 0.4);
  group.add(mill);

  const fly = new Group();
  fly.position.set(-0.4, 2.35, -2.6);
  const wheel = new Mesh(gearGeometry({ teeth: 30, module: 0.14, thickness: 0.24, spokes: 6 }), mats.brass);
  wheel.rotation.x = Math.PI / 2;
  fly.add(wheel);
  for (const sx of [-0.35, 0.35]) {
    const post = new Mesh(new BoxGeometry(0.22, 2.5, 0.22), mats.iron);
    post.position.set(0, -1.2, sx);
    fly.add(post);
  }
  mill.add(fly);
  tl.rise(fly, 0.42, 0.64, 6.5);

  const train = new GearTrain();
  train.add({ teeth: 24, module: 0.18, thickness: 0.26, spokes: 6 }, mats.copper, -1, 0, 0.2);
  train.add({ teeth: 12, module: 0.18, thickness: 0.26 }, mats.brass, 0, 0.4, 0.2);
  train.add({ teeth: 18, module: 0.18, thickness: 0.26, spokes: 5 }, mats.brass, 1, -0.6, 0.2);
  train.group.position.set(-0.6, 0, -0.6);
  mill.add(train.group);
  train.meshes.forEach((m, i) => tl.rise(m, 0.36 + i * 0.04, 0.56 + i * 0.04, 3));

  const press = new Group();
  press.position.set(2.4, 0, 1.4);
  for (const sx of [-0.7, 0.7]) {
    const post = cyl(0.16, 3.1, mats.iron, 12);
    post.position.x = sx;
    press.add(post);
  }
  const beamTop = new Mesh(new BoxGeometry(1.8, 0.35, 0.6), mats.brassWorn);
  beamTop.position.y = 3.15;
  const anvil = cyl(0.55, 0.55, mats.ironDark, 24);
  const ram = new Mesh(new CylinderGeometry(0.42, 0.42, 0.9, 24), mats.brass);
  ram.position.y = 2.3;
  ram.castShadow = true;
  press.add(beamTop, anvil, ram);
  mill.add(press);
  tl.rise(press, 0.5, 0.72, 5.5);

  const belt = new Mesh(new BoxGeometry(5.2, 0.22, 1.0), mats.ironDark);
  belt.position.set(1.4, 0.5, 3.8);
  belt.castShadow = belt.receiveShadow = true;
  mill.add(belt);
  tl.rise(belt, 0.56, 0.74, 3);
  const crates = new InstancedMesh(new BoxGeometry(0.42, 0.34, 0.42), mats.wood, 7);
  crates.castShadow = true;
  mill.add(crates);
  const cd = new Object3D();

  const feed = pipe([new Vector3(-3.7 + 1.6, 3.6, -0.8), new Vector3(-0.5, 4.2, -0.2), new Vector3(2.6 + 2.4, 3.4, 0.4 + 1.4)], 0.07, mats.copper);
  group.add(feed.mesh);
  tl.add(0.8, 0.9, (v) => (feed.mesh.visible = v > 0.5));
  const sparks = new Embers([feed.curve], 8, 0xffa25c, 0.36, 0.2);
  group.add(sparks.points);

  let built = 0;
  return {
    group,
    links: [
      { href: '/work/rag.html', label: 'Enterprise RAG case study', parts: [archive] },
      { href: '/work/signals.html', label: 'signal pipeline case study', parts: [mill] },
    ],
    tags: [
      { label: 'Enterprise RAG · SQL & documents', at: new Vector3(-3.7, 5.9, -0.8) },
      { label: 'Signal mill · Airflow', at: new Vector3(2.2, 4.4, -2.2) },
      { label: 'Fine-tuned transformer press', at: new Vector3(5.0, 4.0, 1.8), small: true },
      { label: 'Extracted events', at: new Vector3(5.6, 1.4, 4.2), small: true },
    ],
    assemble(t) {
      built = clamp01((t - 0.85) / 0.15);
      tl.apply(t);
    },
    update(time, b) {
      const k = Math.min(b, built);
      shelves.forEach((r, i) => (r.rotation.y = time * (0.15 + i * 0.07) * (i % 2 ? -1 : 1) * k));
      wheel.rotation.z = time * 0.8 * k;
      train.update(time * 0.6 * k);
      const stamp = Math.pow(Math.max(0, Math.sin(time * 1.7)), 12) * k;
      ram.position.y = 2.3 - stamp * 1.35;
      for (let i = 0; i < 7; i++) {
        const u = ((i / 7 + time * 0.07) % 1);
        cd.position.set(1.4 - 2.4 + u * 4.8, 0.78, 3.8);
        cd.rotation.y = 0;
        cd.scale.setScalar(k > 0.01 ? 1 : 0.0001);
        cd.updateMatrix();
        crates.setMatrixAt(i, cd.matrix);
      }
      crates.instanceMatrix.needsUpdate = true;
      sparks.update(time, k);
    },
  };
}
