import { CatmullRomCurve3, TubeGeometry, ShaderMaterial, Mesh, Color, type Vector3 } from 'three';

export interface Shared { uTime: { value: number } }

/**
 * A tube along a curve with bands of light travelling along it: data on the wire.
 * uDraw (0 to 1) reveals the tube from its start, so a conduit can draw itself on.
 */
export function conduit(
  points: Vector3[],
  shared: Shared,
  o: { radius?: number; base?: number; pulse?: number; speed?: number; count?: number; dir?: 1 | -1; closed?: boolean } = {},
) {
  const curve = new CatmullRomCurve3(points, o.closed ?? false, 'centripetal');
  const geo = new TubeGeometry(curve, Math.max(48, points.length * 24), o.radius ?? 0.05, 6, o.closed ?? false);
  const material = new ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uDraw: { value: 1 },
      uBase: { value: new Color(o.base ?? 0x4a503d) },
      uPulse: { value: new Color(o.pulse ?? 0xb56d53) },
      uSpeed: { value: o.speed ?? 0.25 },
      uCount: { value: o.count ?? 3 },
      uDir: { value: o.dir ?? 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uDraw, uSpeed, uCount, uDir;
      uniform vec3 uBase, uPulse;
      varying vec2 vUv;
      void main() {
        if (vUv.x > uDraw) discard;
        float x = fract(vUv.x * uCount - uTime * uSpeed * uDir);
        float band = smoothstep(0.0, 0.06, x) * (1.0 - smoothstep(0.06, 0.2, x));
        float head = 1.0 - smoothstep(0.0, 0.02, uDraw - vUv.x);
        gl_FragColor = vec4(uBase + uPulse * (band * 1.5 + head * (1.0 - step(0.999, uDraw))), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return { mesh: new Mesh(geo, material), material, curve };
}
