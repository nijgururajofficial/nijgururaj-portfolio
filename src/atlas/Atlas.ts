import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, DirectionalLight, HemisphereLight, PMREMGenerator,
  SRGBColorSpace, NoToneMapping, VSMShadowMap, PlaneGeometry, BoxGeometry, Mesh, MeshStandardMaterial,
  MeshBasicMaterial, CanvasTexture, RepeatWrapping, Vector3, Vector4, HalfFloatType, DoubleSide, Group,
  InstancedMesh, Object3D, Raycaster, Vector2, type Intersection,
} from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, DepthOfFieldEffect, VignetteEffect, NoiseEffect,
  ToneMappingEffect, ToneMappingMode, SMAAEffect, BlendFunction, OutlineEffect, KernelSize,
} from 'postprocessing';
import { MAP_W, MAP_D, SITES, elevation } from './world';
import { drawMap, paperNormal, woodTexture } from './cartography';
import { createMats } from './materials';
import { buildMindHub } from './sites/mindhub';
import { buildS3cura } from './sites/s3cura';
import { buildFoundry } from './sites/foundry';
import { buildObservatory } from './sites/observatory';
import { SCENES, poseToCamera, lerpPose, type Pose } from './scenes';
import { ease, clamp01, lathe } from './kit';
import type { Site } from './sites/types';

export interface AtlasOptions {
  canvas: HTMLCanvasElement;
  tags: HTMLElement;
  sections: HTMLElement[];
  /** Returns the damped scroll position the camera should follow. */
  scroll: () => number;
  /** Screen rectangles the map labels must avoid (captions, the HUD). */
  blocked: () => { x0: number; y0: number; x1: number; y1: number }[];
  /** Where on screen (px) chapter i wants its subject: the middle of the space its title card leaves free. */
  frameCenter: (i: number) => [number, number];
  quality: 1 | 2;
  reducedMotion: boolean;
}

export interface AtlasPick { href: string; label: string }

export interface AtlasHandle {
  setPaused(p: boolean): void;
  /** The case study under a screen point (px), if a standing machine is there. */
  pick(x: number, y: number): AtlasPick | null;
  /** Outlines the machine that opens `href`, or clears the outline. */
  highlight(href: string | null): void;
  relayout(): void;
  /** Builds the scene for chapter i at progress t and renders one frame (for stills). */
  still(i: number, t: number): void;
}

function envScene() {
  const s = new Scene();
  s.background = new Color(0x0c0906);
  const panel = (color: number, k: number, pos: [number, number, number], w: number, h: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(0xffd3a0, 4.2, [-6, 8, -5], 9, 6);
  panel(0xffe8c8, 2.5, [7, 5, 6], 6, 4);
  panel(0x7d95bd, 1.4, [5, 3, -8], 6, 5);
  panel(0x3a2616, 1, [0, -6, 0], 20, 20);
  return s;
}

export async function createAtlas(o: AtlasOptions): Promise<AtlasHandle> {
  const q = o.quality;
  const renderer = new WebGLRenderer({ canvas: o.canvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 2 ? 1.5 : 1.2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;

  const scene = new Scene();
  scene.background = new Color(0x0a0806);
  const fog = new Fog(0x0a0806, 80, 260);
  scene.fog = fog;
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  pmrem.dispose();

  const camera = new PerspectiveCamera(32, innerWidth / innerHeight, 0.5, 700);

  // light: a low warm key from the north-west, a cool rim, a warm fill
  const keyDir = new Vector3(-0.58, 0.6, -0.55).normalize();
  const key = new DirectionalLight(0xffd8aa, 3.0);
  key.castShadow = true;
  key.shadow.mapSize.set(q === 2 ? 2048 : 1024, q === 2 ? 2048 : 1024);
  key.shadow.radius = 6;
  key.shadow.blurSamples = 12;
  key.shadow.bias = -0.0004;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 220;
  const rim = new DirectionalLight(0x9ab0d6, 0.7);
  rim.position.set(30, 40, -80);
  scene.add(key, key.target, rim, new HemisphereLight(0xd8be93, 0x170e07, 0.32));

  /* ---------- the map ---------- */
  const mapCanvas = await drawMap();
  const mapTex = new CanvasTexture(mapCanvas);
  mapTex.colorSpace = SRGBColorSpace;
  mapTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const fibre = new CanvasTexture(paperNormal());
  fibre.wrapS = fibre.wrapT = RepeatWrapping;
  fibre.repeat.set(26, 18);

  const segX = q === 2 ? 420 : 240;
  const segZ = Math.round((segX * MAP_D) / MAP_W);
  const terrainGeo = new PlaneGeometry(MAP_W, MAP_D, segX, segZ).rotateX(-Math.PI / 2);
  const pos = terrainGeo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setY(i, elevation(pos.getX(i), pos.getZ(i)));
  terrainGeo.computeVertexNormals();
  const terrainMat = new MeshStandardMaterial({ map: mapTex, normalMap: fibre, roughness: 0.9, metalness: 0, envMapIntensity: 0.55 });
  terrainMat.normalScale.set(0.4, 0.4);
  const pits = Object.values(SITES).map((s) => new Vector4(s.x, s.z, s.pit + 0.7, s.h - 0.35));
  terrainMat.onBeforeCompile = (sh) => {
    sh.uniforms.uPits = { value: pits };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uPits[4];\nvarying vec3 vWorldP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        for (int i = 0; i < 4; i++) {
          vec4 p = uPits[i];
          if (distance(vWorldP.xz, p.xy) < p.z && vWorldP.y < p.w) diffuseColor.rgb = vec3(0.05, 0.04, 0.035);
        }`);
  };
  const terrain = new Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  terrain.castShadow = true;
  const slab = new Mesh(new BoxGeometry(MAP_W, 0.4, MAP_D), new MeshStandardMaterial({ color: 0xc9b38a, roughness: 0.95 }));
  slab.position.y = -0.26; // top sits just under the sea so the two never fight for the same depth
  slab.receiveShadow = true;
  const woodTex = new CanvasTexture(woodTexture());
  woodTex.colorSpace = SRGBColorSpace;
  woodTex.wrapS = woodTex.wrapT = RepeatWrapping;
  woodTex.repeat.set(5, 5);
  const table = new Mesh(new PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: woodTex, roughness: 0.48, metalness: 0.05 }));
  table.position.y = -0.4;
  table.receiveShadow = true;
  scene.add(terrain, slab, table);

  /* ---------- sites ---------- */
  const mats = createMats();
  const ctx = { mats, mapTex };
  const sites: Record<string, Site> = {
    mindhub: buildMindHub(ctx),
    s3cura: buildS3cura(ctx),
    foundry: buildFoundry(ctx),
    observatory: buildObservatory(ctx),
  };
  const siteGroup = new Group();
  Object.values(sites).forEach((s) => {
    s.group.traverse((m) => {
      const mesh = m as Mesh;
      if (mesh.isMesh && !(mesh.material as { isShaderMaterial?: boolean }).isShaderMaterial) { mesh.castShadow = true; mesh.receiveShadow = true; }
    });
    siteGroup.add(s.group);
  });
  scene.add(siteGroup);

  // a brass collar around every hatch, so the tiles read as a door in the map before they open
  const collarMat = mats.tile.clone();
  collarMat.color.set(0x8a6a3e);
  collarMat.side = DoubleSide;
  const tickGeo = new BoxGeometry(0.045, 0.03, 0.42);
  const d3 = new Object3D();
  for (const s of Object.values(SITES)) {
    const r0 = s.pit - 0.35, r1 = s.pit + 1.75;
    const collar = lathe([[r1, -0.35], [r1, 0.08], [r1 - 0.14, 0.17], [r0 + 0.12, 0.17], [r0, 0.1], [r0, -0.35]], collarMat, 160);
    collar.position.set(s.x, s.h, s.z);
    const n = Math.round(s.pit * 9);
    const ticks = new InstancedMesh(tickGeo, mats.ironDark, n);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = (r0 + r1) / 2 + (k % 5 === 0 ? 0 : 0.1);
      d3.position.set(s.x + Math.cos(a) * rr, s.h + 0.18, s.z + Math.sin(a) * rr);
      d3.rotation.set(0, -a + Math.PI / 2, 0);
      d3.scale.set(1, 1, k % 5 === 0 ? 1.6 : 1);
      d3.updateMatrix();
      ticks.setMatrixAt(k, d3.matrix);
    }
    collar.receiveShadow = collar.castShadow = true;
    scene.add(collar, ticks);
  }

  /* ---------- machines as doors: what each clickable part opens ---------- */
  type Door = AtlasPick & { site: string; meshes: Mesh[] };
  const doors: Door[] = [];
  const doorOf = new Map<Object3D, Door>();
  for (const [id, s] of Object.entries(sites)) {
    for (const l of s.links) {
      const meshes: Mesh[] = [];
      l.parts.forEach((p) => p.traverse((o) => {
        const m = o as Mesh;
        const mat = m.material as { transparent?: boolean; isShaderMaterial?: boolean } | undefined;
        if (m.isMesh && mat && !mat.transparent && !mat.isShaderMaterial) meshes.push(m);
      }));
      const door = { href: l.href, label: l.label, site: id, meshes };
      doors.push(door);
      meshes.forEach((m) => doorOf.set(m, door));
    }
  }
  const assembled: Record<string, number> = {};

  /* ---------- labels ---------- */
  const tagEls: { el: HTMLElement; site: string; world: Vector3; small: boolean; on: boolean; hidden: boolean }[] = [];
  for (const [id, s] of Object.entries(sites)) {
    s.group.updateMatrixWorld(true);
    for (const t of s.tags) {
      const el = document.createElement('span');
      el.className = `atlas-tag${t.small ? ' small' : ''}`;
      el.textContent = t.label;
      o.tags.appendChild(el);
      tagEls.push({ el, site: id, world: s.group.localToWorld(t.at.clone()), small: Boolean(t.small), on: false, hidden: false });
    }
  }

  /* ---------- post-processing ---------- */
  const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));
  const dof = q === 2 ? new DepthOfFieldEffect(camera, { focusDistance: 30, focusRange: 12, bokehScale: 2.4, resolutionScale: 0.5 }) : null;
  if (dof) composer.addPass(new EffectPass(camera, dof));
  const bloom = new BloomEffect({ luminanceThreshold: 0.9, luminanceSmoothing: 0.25, intensity: 0.85, mipmapBlur: true, radius: 0.7 });
  const vignette = new VignetteEffect({ darkness: 0.62, offset: 0.28 });
  const grain = new NoiseEffect({ premultiply: true, blendFunction: BlendFunction.SCREEN });
  grain.blendMode.opacity.value = 0.12;
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  // a warm outline around the machine under the pointer, so it reads as something to open
  const outline = new OutlineEffect(scene, camera, {
    blendFunction: BlendFunction.SCREEN, edgeStrength: 7, pulseSpeed: 0.3, visibleEdgeColor: 0xffd59a, hiddenEdgeColor: 0x8a6230,
    kernelSize: KernelSize.VERY_SMALL, blur: true, xRay: true, resolutionScale: 1,
  });
  composer.addPass(new EffectPass(camera, outline, bloom, vignette, grain, tone));
  composer.addPass(new EffectPass(camera, new SMAAEffect()));

  /* ---------- scroll → camera ---------- */
  const sectionTops: number[] = [];
  const sectionHeights: number[] = [];
  let vw = innerWidth, vh = innerHeight;
  const measure = () => {
    vw = innerWidth;
    vh = innerHeight;
    o.sections.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      sectionTops[i] = r.top + scrollY;
      sectionHeights[i] = Math.max(1, r.height - vh * 0.4);
    });
    renderer.setSize(vw, vh, false);
    composer.setSize(vw, vh);
    camera.aspect = vw / vh;
    camera.fov = camera.aspect < 1 ? 40 : 32;
    camera.updateProjectionMatrix();
    // tall screens: pull back from the machines, but let the overviews fill the screen and crop the sides
    distScale = camera.aspect < 1 ? Math.min(2, 0.85 / camera.aspect) : 1;
    overviewScale = camera.aspect < 1 ? Math.min(1.35, 0.62 / camera.aspect) : 1;
  };
  let distScale = 1, overviewScale = 1;
  measure();

  const localT = (i: number, y: number) => clamp01((y - sectionTops[i]) / sectionHeights[i]);
  const tmpPos = new Vector3(), tmpA = new Vector3(), tmpB = new Vector3(), lift = new Vector3();
  const target = new Vector3();
  const frameShift = (i: number) => {
    const [cx, cy] = o.frameCenter(i);
    return [vw / 2 - cx, vh / 2 - cy];
  };
  const scaled = (p: Pose, i: number): Pose => {
    const k = SCENES[i].site ? distScale : overviewScale;
    return k === 1 ? p : { ...p, dist: p.dist * k };
  };

  // One continuous swoop per chapter: from where the last chapter rested, up over the map and down
  // past this chapter's opening framing (cfg.start) into its resting framing (cfg.end), easing out the
  // whole way. Smootherstep has zero speed and zero acceleration at both ends, so the camera floats
  // in and out of every move instead of braking. After the swoop the camera dwells, barely breathing,
  // while the card is read.
  const SWOOP = 0.6;
  const smoother = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
  const tmpC = new Vector3();
  const poseAt = (y: number): { pose: Pose; position: Vector3; shift: number[]; scene: number } => {
    let i = 0;
    for (let k = 0; k < SCENES.length; k++) if (y >= sectionTops[k] - 1) i = k;
    const t = localT(i, y);
    const cfg = SCENES[i];
    if (o.reducedMotion) return { pose: cfg.end, position: poseToCamera(scaled(cfg.end, i), tmpPos), shift: frameShift(i), scene: i };
    const k = smoother(clamp01(t / SWOOP));
    const from = i > 0 ? SCENES[i - 1].end : cfg.start;
    poseToCamera(scaled(from, i > 0 ? i - 1 : i), tmpA);
    poseToCamera(scaled(cfg.start, i), tmpB);
    poseToCamera(scaled(cfg.end, i), tmpC);
    lift.copy(tmpA).lerp(tmpB, 0.5);
    if (i > 0) lift.y += tmpA.distanceTo(tmpB) * 0.3 + 10;
    const u = 1 - k;
    const b0 = u * u * u, b1 = 3 * u * u * k, b2 = 3 * u * k * k, b3 = k * k * k;
    tmpPos.set(
      b0 * tmpA.x + b1 * lift.x + b2 * tmpB.x + b3 * tmpC.x,
      b0 * tmpA.y + b1 * lift.y + b2 * tmpB.y + b3 * tmpC.y,
      b0 * tmpA.z + b1 * lift.z + b2 * tmpB.z + b3 * tmpC.z,
    );
    const pose = lerpPose(from, cfg.end, k);
    // the dwell: a slow sway of a fraction of a degree around the subject, so the frame is alive but still
    const dwell = smoother(clamp01((t - SWOOP) / 0.15));
    if (dwell > 0) {
      const a = Math.sin(time * 0.21) * 0.006 * dwell;
      const dx = tmpPos.x - pose.target[0], dz = tmpPos.z - pose.target[2];
      tmpPos.x = pose.target[0] + dx * Math.cos(a) - dz * Math.sin(a);
      tmpPos.z = pose.target[2] + dx * Math.sin(a) + dz * Math.cos(a);
      tmpPos.y += Math.sin(time * 0.33) * 0.04 * dwell;
    }
    const s0 = frameShift(i > 0 ? i - 1 : i), s1 = frameShift(i);
    return { pose, position: tmpPos, shift: [s0[0] + (s1[0] - s0[0]) * k, s0[1] + (s1[1] - s0[1]) * k], scene: i };
  };

  const ray = new Raycaster();
  const dir = new Vector3();
  const hits: Intersection[] = [];
  let occ = 0;

  /* ---------- render loop ---------- */
  let paused = false, raf = 0, last = performance.now(), time = 0, ready = false;
  const assemble = (y: number) => {
    SCENES.forEach((cfg, i) => {
      if (!cfg.site) return;
      const a = o.reducedMotion ? (y >= sectionTops[i] - vh ? 1 : 0) : clamp01((localT(i, y) - 0.04) / 0.6);
      assembled[cfg.site] = a;
      sites[cfg.site].assemble(ease.inOut(a));
    });
  };

  const frame = (y: number, dt: number) => {
    time += o.reducedMotion ? 0 : dt;
    const { pose, position, shift, scene: sc } = poseAt(y);
    camera.position.copy(position);
    target.set(...pose.target);
    camera.lookAt(target);
    camera.setViewOffset(vw, vh, shift[0], shift[1], vw, vh);
    const dist = camera.position.distanceTo(target);
    fog.near = dist * 1.15;
    fog.far = dist * 3.2 + 60;
    if (dof) {
      dof.cocMaterial.focusDistance = dist;
      dof.cocMaterial.focusRange = Math.max(6, dist * 0.42);
      dof.bokehScale = dist > 60 ? 1.2 : 2.6;
    }
    // keep the shadow frustum around what the camera is looking at
    const half = Math.min(90, Math.max(16, dist * 0.7));
    const sc2 = key.shadow.camera;
    if (sc2.right !== half) {
      sc2.left = sc2.bottom = -half;
      sc2.right = sc2.top = half;
      sc2.updateProjectionMatrix();
    }
    key.target.position.copy(target);
    key.position.copy(target).addScaledVector(keyDir, 90);

    assemble(y);
    for (const s of Object.values(sites)) s.update(time, 1);
    composer.render(dt);

    // map labels for the site in view
    const cfg = SCENES[sc];
    const blocked = o.blocked();
    const placed: typeof blocked = [];
    const t = localT(sc, y);
    const active = tagEls.filter((g) => g.site === cfg.site);
    if (active.length && t > 0.55) {
      const g = active[occ++ % active.length];
      dir.copy(g.world).sub(camera.position);
      const len = dir.length();
      ray.set(camera.position, dir.normalize());
      ray.far = len - 0.9;
      hits.length = 0;
      ray.intersectObject(sites[g.site].group, true, hits);
      g.hidden = hits.some((h) => {
        const m = h.object as Mesh;
        const mat = m.material as { transparent?: boolean; isShaderMaterial?: boolean };
        return m.isMesh && !mat.transparent && !mat.isShaderMaterial && m.visible;
      });
    }
    for (const tag of tagEls) {
      let on = cfg.site === tag.site && t > 0.6 && t < 0.92 && !tag.hidden;
      let x = 0, yy = 0;
      if (on) {
        tmpA.copy(tag.world).project(camera);
        x = (tmpA.x * 0.5 + 0.5) * vw;
        yy = (-tmpA.y * 0.5 + 0.5) * vh;
        const w = tag.el.offsetWidth || 120;
        const r = { x0: x - w / 2 - 6, y0: yy - 18, x1: x + w / 2 + 6, y1: yy + 6 };
        on = tmpA.z < 1 && r.x0 > 8 && r.x1 < vw - 8 && r.y0 > 70 && r.y1 < vh - 80
          && !blocked.some((b) => r.x0 < b.x1 && r.x1 > b.x0 && r.y0 < b.y1 && r.y1 > b.y0)
          && !placed.some((b) => r.x0 < b.x1 && r.x1 > b.x0 && r.y0 < b.y1 && r.y1 > b.y0);
        if (on) placed.push(r);
      }
      if (on) tag.el.style.transform = `translate3d(${x.toFixed(1)}px, ${yy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      if (on !== tag.on) {
        tag.on = on;
        tag.el.classList.toggle('on', on);
      }
    }
    if (!ready) {
      ready = true;
      o.canvas.classList.add('ready');
    }
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!paused) frame(o.scroll(), dt);
  };
  raf = requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  });

  // ?debug exposes the pipeline for inspection in the console
  if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as { __atlasDebug: unknown }).__atlasDebug = { renderer, composer, scene, camera, sites, bloom, outline, dof, key };
  }

  const pickRay = new Raycaster();
  const ndc = new Vector2();
  const pickHits: Intersection[] = [];
  let lit: string | null = null;

  return {
    setPaused(p) { paused = p; },
    pick(x, y) {
      if (paused) return null;
      const live = doors.filter((d) => (assembled[d.site] ?? 0) > 0.75);
      if (!live.length) return null;
      ndc.set((x / vw) * 2 - 1, -(y / vh) * 2 + 1);
      pickRay.setFromCamera(ndc, camera);
      pickHits.length = 0;
      pickRay.intersectObjects(live.flatMap((d) => d.meshes), false, pickHits);
      const door = pickHits.length ? doorOf.get(pickHits[0].object) : undefined;
      return door ? { href: door.href, label: door.label } : null;
    },
    highlight(href) {
      if (href === lit) return;
      lit = href;
      const door = doors.find((d) => d.href === href);
      if (door) outline.selection.set(door.meshes);
      else outline.selection.clear();
    },
    relayout() { measure(); },
    still(i, t) {
      const y = sectionTops[i] + sectionHeights[i] * t;
      time = 6;
      frame(y, 0);
    },
  };
}
