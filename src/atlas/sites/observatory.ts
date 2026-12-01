import {
  Group, Mesh, TorusGeometry, Vector3, SphereGeometry, RingGeometry, ShaderMaterial,
  AdditiveBlending, DoubleSide, Color, MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry,
} from 'three';
import { HexField, Timeline, lathe, cyl, rivets, clamp01 } from '../kit';
import { SITES } from '../world';
import type { Site, SiteCtx } from './types';

/**
 * The Observatory on the southern peak. A dome splits open and a brass telescope rises; an
 * orrery beside it carries a planet whose star dims as it crosses in front (a transit, as
 * TESS sees it); and above, a black sphere wears a glowing accretion disk, for the Kerr renderer.
 */
export function buildObservatory({ mats, mapTex }: SiteCtx): Site {
  const s = SITES.observatory;
  const group = new Group();
  group.position.set(s.x, s.h, s.z);
  const tl = new Timeline();

  const field = new HexField(s.x, s.z, -0.17, s.pit + 0.7, mapTex, mats.tile);
  group.add(field.group);
  tl.add(0, 0.4, (k) => field.apply(k), (x) => x);

  // drum, dome halves, telescope
  const obs = new Group();
  obs.position.set(-0.6, 0, -0.4);
  obs.add(lathe([[0, 0], [2.5, 0], [2.5, 0.3], [2.3, 0.42], [2.25, 1.9], [2.42, 2.0], [2.42, 2.12], [0, 2.12]], mats.stone, 56));
  obs.add(rivets(2.4, 2.06, 28, mats.gold, 0.05));
  const halves = [0, 1].map((i) => {
    const h = new Mesh(new SphereGeometry(2.3, 48, 24, i ? Math.PI : 0, Math.PI, 0, Math.PI / 2), mats.brass);
    h.position.y = 2.12;
    h.castShadow = true;
    obs.add(h);
    return h;
  });
  const scope = new Group();
  scope.position.y = 2.2;
  const tube = lathe([[0, 0], [0.32, 0], [0.32, 2.6], [0.42, 2.7], [0.42, 3.1], [0.3, 3.1], [0, 3.1]], mats.gold, 32);
  tube.position.y = -0.4;
  const mount = new Group();
  mount.add(tube);
  scope.add(mount);
  obs.add(scope);
  group.add(obs);
  tl.rise(obs, 0.3, 0.56, 6, 0.5);
  tl.add(0.66, 0.82, (k) => {
    halves[0].rotation.y = -k * 0.75;
    halves[1].rotation.y = k * 0.75;
  });
  tl.add(0.72, 0.92, (k) => {
    scope.position.y = 2.2 + k * 0.6;
    mount.rotation.x = -k * 0.75;
    scope.visible = k > 0.01;
  });

  // the orrery: a star, two rings and a transiting planet
  const orrery = new Group();
  orrery.position.set(3.8, 0, 1.6);
  orrery.add(cyl(0.12, 2.0, mats.iron, 12));
  const star = new Mesh(new SphereGeometry(0.45, 32, 16), new MeshStandardMaterial({ color: 0xffe2b0, emissive: new Color(0xffb766), emissiveIntensity: 4 }));
  star.position.y = 2.4;
  const orbit = new Mesh(new TorusGeometry(1.5, 0.025, 6, 96), mats.brass);
  orbit.rotation.x = Math.PI / 2;
  orbit.position.y = 2.4;
  const arm = new Group();
  arm.position.y = 2.4;
  const planet = new Mesh(new SphereGeometry(0.17, 20, 12), mats.copper);
  planet.position.x = 1.5;
  arm.add(planet);
  orrery.add(star, orbit, arm);
  group.add(orrery);
  tl.rise(orrery, 0.5, 0.72, 4.6);

  // the black hole: an obsidian sphere wearing a hot, turning disk
  const hole = new Group();
  hole.position.set(-3.6, 6.4, -2.6);
  // the shadow itself: no light comes back from it, so it is drawn as pure black
  hole.add(new Mesh(new SphereGeometry(0.9, 48, 32), new MeshBasicMaterial({ color: 0x000000 })));
  // the far side of the disk, bent over and under the shadow by gravity; always faces the viewer
  const lensMat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vP; void main() {
      vP = position.xy;
      vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      mv.xy += position.xy;
      gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOn; varying vec2 vP;
      void main() {
        float r = length(vP);
        float a = atan(vP.y, vP.x);
        float top = smoothstep(-0.15, 0.6, vP.y / max(r, 0.001));
        float band = exp(-pow((r - 1.18) / 0.16, 2.0)) * mix(0.28, 1.0, top);
        float rim = exp(-pow((r - 0.96) / 0.035, 2.0)) * 0.9;
        float flicker = 0.85 + 0.15 * sin(a * 5.0 + uTime * 1.7);
        vec3 c = mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.88, 0.7), clamp(band, 0.0, 1.0));
        gl_FragColor = vec4(c * (band * 1.6 * flicker + rim) * uOn, 1.0);
      }`,
  });
  hole.add(new Mesh(new PlaneGeometry(3.4, 3.4), lensMat));
  const diskMat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOn; varying vec2 vP;
      void main() {
        float r = length(vP);
        float a = atan(vP.y, vP.x);
        float t = smoothstep(1.05, 1.25, r) * (1.0 - smoothstep(1.9, 2.6, r));
        float swirl = 0.6 + 0.4 * sin(a * 3.0 - uTime * 2.4 / r + r * 5.0);
        float side = 0.65 + 0.35 * cos(a);
        vec3 c = mix(vec3(1.0, 0.45, 0.15), vec3(1.0, 0.9, 0.75), smoothstep(2.0, 1.1, r));
        gl_FragColor = vec4(c * t * swirl * side * 2.2 * uOn, 1.0);
      }`,
  });
  const disk = new Mesh(new RingGeometry(1.0, 2.6, 96, 1), diskMat);
  disk.rotation.x = Math.PI / 2 - 0.25;
  const photon = new Mesh(new TorusGeometry(0.98, 0.03, 8, 96), mats.lamp);
  photon.rotation.x = Math.PI / 2 - 0.25;
  hole.add(disk, photon);
  group.add(hole);
  tl.grow(hole, 0.78, 0.94);
  tl.add(0.84, 1, (k) => (diskMat.uniforms.uOn.value = lensMat.uniforms.uOn.value = k));

  const starMat = star.material as MeshStandardMaterial;
  let built = 0;
  return {
    group,
    links: [
      { href: '/work/kerr.html', label: 'Kerr renderer case study', parts: [obs, hole] },
      { href: '/work/tess.html', label: 'TESS hunter case study', parts: [orrery] },
    ],
    tags: [
      { label: 'Kerr black hole renderer', at: new Vector3(-3.6, 8.0, -2.6) },
      { label: 'TESS · transit search', at: new Vector3(3.8, 3.6, 1.6) },
      { label: 'The observatory', at: new Vector3(-0.6, 5.2, -0.4), small: true },
    ],
    assemble(t) {
      built = clamp01((t - 0.85) / 0.15);
      tl.apply(t);
    },
    update(time, b) {
      const k = Math.min(b, built);
      const ang = time * 0.9 * k;
      arm.rotation.y = ang;
      // the star dims while the planet passes between it and the viewer (towards +z)
      const front = Math.cos(ang + Math.PI / 2);
      starMat.emissiveIntensity = 4 * (1 - 0.45 * Math.pow(Math.max(0, front), 24) * k);
      disk.rotation.z = time * 0.2;
      diskMat.uniforms.uTime.value = lensMat.uniforms.uTime.value = time;
      scope.rotation.y = Math.sin(time * 0.15) * 0.6 * k;
    },
  };
}
