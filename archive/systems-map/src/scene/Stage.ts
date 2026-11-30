import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, DirectionalLight, HemisphereLight, PMREMGenerator,
  NeutralToneMapping, PCFShadowMap, SRGBColorSpace, Vector2, Vector3, Mesh, Raycaster, type Object3D,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createMaterials, C } from './materials';
import { createFloor } from './Floor';
import { CameraRig } from './CameraRig';
import { Tags } from './Tags';
import { LAYOUT, baseY, deg } from './realms/layout';
import { buildOverview } from './realms/R00Overview';
import { buildMindHub } from './realms/R01MindHub';
import { buildS3cura } from './realms/R02S3cura';
import { buildSystems } from './realms/R03Systems';
import { buildExplorations } from './realms/R04Explorations';
import { buildMap } from './realms/R05Map';
import type { Realm, RealmCtx, RealmPart } from './realms/types';
import type { StageHandle, StageOptions } from './api';
import { freeRegion, isPortrait, hudHeight, type Region } from '../ui/layout';

const BUILDERS = [buildOverview, buildMindHub, buildS3cura, buildSystems, buildExplorations, buildMap];
const KEY_OFFSET = new Vector3(18, 36, 22);
const idle = (cb: () => void) =>
  'requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 600 }) : setTimeout(cb, 60);

declare global {
  interface Window { __framing?: unknown; __stage?: StageHandle }
}

export async function createStage(o: StageOptions): Promise<StageHandle> {
  const tier = o.tier;
  const renderer = new WebGLRenderer({ canvas: o.canvas, antialias: tier === 2, alpha: false, stencil: false, powerPreference: 'high-performance' });
  let dpr = Math.min(window.devicePixelRatio || 1, tier === 2 ? 2 : 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = tier === 2;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(C.ground);
  const fog = new Fog(C.ground, 70, 170);
  scene.fog = fog;
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;
  pmrem.dispose();

  const camera = new PerspectiveCamera(34, innerWidth / innerHeight, 0.5, 600);
  const key = new DirectionalLight(0xffffff, 2.7);
  key.position.copy(KEY_OFFSET);
  key.castShadow = tier === 2;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -16;
  key.shadow.camera.right = key.shadow.camera.top = 16;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 120;
  key.shadow.bias = -0.0006;
  scene.add(key, key.target, new HemisphereLight(0xb4bfd9, C.ground, 0.95));

  const mats = createMaterials();
  const shared = { uTime: { value: 0 } };
  const floor = createFloor(mats);
  scene.add(floor.floor, floor.boards);

  const tags = new Tags(document.querySelector<HTMLElement>('.tags')!);
  const realms: (Realm | null)[] = LAYOUT.map(() => null);
  const build = (i: number) => {
    if (realms[i]) return;
    const e = LAYOUT[i];
    const ctx: RealmCtx = { mats, shared, tier, layout: e, az: deg(e.az) };
    const r = BUILDERS[i](ctx);
    r.group.position.set(e.x, baseY(e), e.z);
    r.group.traverse((m) => {
      if (m instanceof Mesh) {
        m.castShadow = tier === 2;
        m.receiveShadow = tier === 2;
      }
    });
    scene.add(r.group);
    r.group.updateMatrixWorld(true);
    r.tags.forEach((t) => tags.add(i, t.label, r.group.localToWorld(t.at.clone()), t.minor, t.part, t.align));
    r.assemble(i === 0 ? 1 : 0);
    realms[i] = r;
  };
  build(0);
  build(1);
  const queue = [2, 3, 4, 5];
  const buildNext = () => {
    const i = queue.shift();
    if (i === undefined) return;
    build(i);
    renderer.compileAsync(realms[i]!.group, camera, scene).catch(() => undefined);
    idle(buildNext);
  };
  idle(buildNext);

  /* ---------- layout ---------- */
  const rig = new CameraRig();
  let vw = innerWidth, vh = innerHeight, portrait = isPortrait(), hudH = hudHeight();
  let regions: Region[] = [];
  let cardRects: Region[] = [];
  let railRect: Region | null = null;
  const relayout = () => {
    vw = innerWidth;
    vh = innerHeight;
    portrait = isPortrait();
    hudH = hudHeight();
    renderer.setSize(vw, vh, false);
    regions = o.sections.map((s) => freeRegion(s));
    const rail = document.querySelector<HTMLElement>('.rail ol')?.getBoundingClientRect();
    railRect = rail && rail.width ? { x0: rail.left - 12, y0: rail.top - 8, x1: vw, y1: rail.bottom + 8 } : null;
    rig.layout(regions, vw, vh, portrait);
    dirty = true;
  };

  /* ---------- state ---------- */
  let still = o.still;
  let paused = false;
  let dirty = true;
  let raf = 0;
  let last = performance.now();
  let time = still ? 2.4 : 0;
  let frame = 0;
  let ready = false;
  let lastRealm = -1;
  const assembly = LAYOUT.map(() => 0);
  const weights = LAYOUT.map(() => 0);
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, cx: -1, cy: -1, moved: false, overUi: true };
  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', (e) => {
      pointer.tx = (e.clientX / vw) * 2 - 1;
      pointer.ty = (e.clientY / vh) * 2 - 1;
      pointer.cx = e.clientX;
      pointer.cy = e.clientY;
      pointer.overUi = Boolean((e.target as Element | null)?.closest?.('.realm-card, .hud, .rail, .pill, dialog, a, button'));
      pointer.moved = true;
    }, { passive: true });
  }

  /* ---------- highlighting: card line ↔ numbered part ---------- */
  const levels = new Map<RealmPart, number>();
  let cardHot: { realm: number; part: number } | null = null;
  let sceneHot: { realm: number; part: RealmPart } | null = null;
  const ray = new Raycaster();
  const ndc = new Vector2();
  const findPart = (realm: Realm, obj: Object3D | null): RealmPart | null => {
    for (let n = obj; n; n = n.parent) {
      for (const p of realm.parts) if (p.pieces.some((pc) => pc.group === n)) return p;
    }
    return null;
  };
  const pickPart = (near: number) => {
    const r = realms[near];
    if (!r || !r.parts.length || pointer.overUi || weights[near] < 0.7) return null;
    ndc.set((pointer.cx / vw) * 2 - 1, -(pointer.cy / vh) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const targets = r.parts.flatMap((p) => p.pieces.flatMap((pc) => pc.hit));
    const hit = ray.intersectObjects(targets, false)[0];
    const part = hit ? findPart(r, hit.object) : null;
    return part ? { realm: near, part } : null;
  };
  const updateHover = (near: number) => {
    if (!pointer.moved) return;
    pointer.moved = false;
    const next = pickPart(near);
    if (next?.part !== sceneHot?.part) {
      sceneHot = next;
      o.onPartHover(next?.realm ?? near, next?.part.id ?? null);
      document.documentElement.style.cursor = next?.part.caseId ? 'pointer' : '';
      dirty = true;
    }
  };
  addEventListener('click', (e) => {
    if (!sceneHot?.part.caseId || (e.target as Element | null)?.closest?.('a, button, input, summary, dialog, .realm-card, .hud')) return;
    o.onPartClick(sceneHot.part.caseId);
  });
  const applyHighlight = (dt: number) => {
    const active = sceneHot ? { realm: sceneHot.realm, part: sceneHot.part.id } : cardHot;
    let moving = false;
    realms.forEach((r, i) => {
      r?.parts.forEach((p) => {
        const target = active && active.realm === i && active.part === p.id ? 1 : 0;
        const cur = levels.get(p) ?? 0;
        const next = Math.abs(target - cur) < 0.002 ? target : cur + (target - cur) * Math.min(1, dt * 10);
        if (next !== cur) moving = true;
        levels.set(p, next);
        p.pieces.forEach((pc) => pc.setHot(next));
      });
    });
    tags.setHot(active?.realm ?? -1, active?.part ?? null);
    return moving;
  };

  /* ---------- governor: step quality down when frames run long ---------- */
  const samples: number[] = [];
  let cooldown = 120;
  const govern = (ms: number) => {
    if (cooldown > 0) { cooldown--; return; }
    samples.push(ms);
    if (samples.length < 90) return;
    const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
    samples.length = 0;
    if (avg <= 22) return;
    cooldown = 120;
    if (dpr > 1) {
      dpr = Math.max(1, dpr - 0.25);
      renderer.setPixelRatio(dpr);
      renderer.setSize(vw, vh, false);
    } else if (renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = false;
      key.castShadow = false;
      scene.traverse((m) => { if (m instanceof Mesh) (m.material as { needsUpdate: boolean }).needsUpdate = true; });
    } else if (avg > 28) {
      stop();
      o.onDegrade('slow frames');
    }
  };

  /* ---------- debug framing overlay ---------- */
  const dbg = o.debug ? debugOverlay() : null;
  const publishFraming = (i: number) => {
    const h = rig.hold(i);
    if (!h) return;
    const fpx = vh / 2 / Math.tan(deg(rig.fov) / 2);
    const p = h.target.clone().project(camera);
    const sx = (p.x * 0.5 + 0.5) * vw, sy = (-p.y * 0.5 + 0.5) * vh;
    const k = (fpx / Math.max(1, rig.distance)) * 0.95;
    const [rx, ry] = LAYOUT[i].ext;
    const monument = { x0: sx - rx * k, y0: sy - ry * k, x1: sx + rx * k, y1: sy + ry * k };
    const card = cardRects[i];
    const ix = Math.max(0, Math.min(monument.x1, vw) - Math.max(monument.x0, 0));
    const iy = Math.max(0, Math.min(monument.y1, vh) - Math.max(monument.y0, 0));
    const onScreen = (ix * iy) / ((monument.x1 - monument.x0) * (monument.y1 - monument.y0));
    const overlap = card ? monument.x0 < card.x1 && monument.x1 > card.x0 && monument.y0 < card.y1 && monument.y1 > card.y0 : false;
    window.__framing = { realm: i, monument, card, region: regions[i], overlap, onScreen, settled: o.director.settled, vw, vh };
    dbg?.draw(monument, card, regions[i], overlap);
  };

  const readCards = () => {
    cardRects = o.sections.map((s) => {
      const c = s.querySelector<HTMLElement>('.realm-card');
      if (!c) return { x0: 0, y0: 0, x1: 0, y1: 0 };
      const r = c.getBoundingClientRect();
      return { x0: r.left, y0: Math.max(r.top, 0), x1: r.right, y1: Math.min(r.bottom, vh) };
    });
  };

  const aimLight = (i: number, snap: boolean) => {
    const f = LAYOUT[Math.min(5, i)];
    key.target.position.lerp(new Vector3(f.x, 0, f.z), snap ? 1 : 0.06);
    key.position.copy(key.target.position).add(KEY_OFFSET);
  };

  /* ---------- render loop ---------- */
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const ms = now - last;
    const dt = Math.min(0.05, ms / 1000);
    last = now;
    if (paused) return;

    o.director.tick(still ? 1 : dt);
    const settled = o.director.settled;
    const pose = still ? { i: o.director.current, f: 0 } : o.director.pose();
    const near = pose.i + (pose.f > 0.5 ? 1 : 0);
    updateHover(near);
    const glowing = applyHighlight(dt || 0.016);
    if (still) {
      if (!dirty && !glowing && pose.i === lastRealm) return;
      lastRealm = pose.i;
    } else {
      time += dt;
      // once the camera rests and only slow motion remains, draw every other frame
      frame++;
      if (settled && !dirty && !glowing && frame % 2) return;
    }
    dirty = false;

    shared.uTime.value = time;
    if (still) assembly.forEach((_, k) => (assembly[k] = k <= pose.i ? 1 : 0));
    else o.director.assembly(assembly);
    o.director.weights(weights);
    realms.forEach((r, i) => {
      if (!r) return;
      const visible = i === 5 || near >= 4 || Math.abs(i - near) <= 1;
      r.group.visible = visible;
      if (!visible) return;
      r.assemble(assembly[i]);
      r.update(time, dt);
    });
    floor.uniforms.uGlow.value = assembly[5];

    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    const w = Math.max(...weights);
    rig.apply(camera, pose, vw, vh, time, still ? { x: 0, y: 0 } : pointer, still ? 0 : w);
    // fog tracks the camera, so the floor melts into the ground at any distance
    fog.near = rig.distance * 1.1;
    fog.far = rig.distance * 2.6 + 40;
    aimLight(near, still);

    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      o.onReady();
    }
    readCards();
    const blocked = [...cardRects.filter((_, i) => weights[i] > 0.05), { x0: 0, y0: 0, x1: vw, y1: hudH + 6 }];
    if (railRect && !portrait) blocked.push(railRect); // the realm rail
    tags.update(camera, vw, vh, weights, blocked, portrait);
    if (pose.f === 0) publishFraming(pose.i);
    if (!still && ms < 200) govern(ms);
  };

  const start = () => {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (!paused) start();
  });
  o.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stop();
    o.onDegrade('context lost');
  });
  o.canvas.addEventListener('webglcontextrestored', () => o.onRestore());

  relayout();
  start();

  const handle: StageHandle = {
    setPaused(p) {
      paused = p;
      if (p) tags.hideAll();
      else {
        dirty = true;
        start();
      }
    },
    setStill(s) {
      still = s;
      if (s) time = 2.4;
      dirty = true;
    },
    relayout() {
      relayout();
    },
    highlight(realm, part) {
      cardHot = part === null ? null : { realm, part };
      dirty = true;
    },
    async renderStill(i, centred = false) {
      while (queue.length) build(queue.shift()!);
      still = true;
      time = 2.4;
      relayout();
      if (centred) {
        const full = { x0: 0, y0: 0, x1: vw, y1: vh };
        rig.layout(regions.map(() => full), vw, vh, portrait);
      }
      realms.forEach((r, k) => {
        if (!r) return;
        r.group.visible = k === 5 || i >= 4 || Math.abs(k - i) <= 1;
        r.assemble(k <= i ? 1 : 0);
        r.update(time, 0.016);
      });
      floor.uniforms.uGlow.value = i === 5 ? 1 : 0;
      tags.hideAll();
      rig.apply(camera, { i, f: 0 }, vw, vh, 0, { x: 0, y: 0 }, 0);
      fog.near = rig.distance * 1.1;
      fog.far = rig.distance * 2.6 + 40;
      aimLight(i, true);
      await renderer.compileAsync(scene, camera);
      renderer.render(scene, camera);
      lastRealm = i;
    },
  };
  window.__stage = handle;
  return handle;
}

function debugOverlay() {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:50';
  const mk = (color: string) => {
    const b = document.createElement('div');
    b.style.cssText = `position:absolute;border:1px dashed ${color}`;
    el.appendChild(b);
    return b;
  };
  const mon = mk('#ff7a45'), card = mk('#4c7dff'), region = mk('#e6e8ec');
  document.body.appendChild(el);
  const place = (b: HTMLElement, r?: Region) => {
    if (!r) return void (b.style.display = 'none');
    b.style.display = 'block';
    b.style.left = `${r.x0}px`;
    b.style.top = `${r.y0}px`;
    b.style.width = `${Math.max(0, r.x1 - r.x0)}px`;
    b.style.height = `${Math.max(0, r.y1 - r.y0)}px`;
  };
  return {
    draw(m: Region, c: Region | undefined, r: Region | undefined, overlap: boolean) {
      place(mon, m);
      place(card, c);
      place(region, r);
      mon.style.borderStyle = overlap ? 'solid' : 'dashed';
    },
  };
}
