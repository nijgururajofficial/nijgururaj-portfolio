import { getGL, buildProgram, fitCanvas, animate, prefersReducedMotion, coarsePointer, FULLSCREEN_VS } from './core';
import { rng } from '../lib/rng';

/*
  The hero: thousands of requests streaming in from the left along lanes of light, converging
  on one glowing system, and fanning out to the right as warm responses. Every particle's
  position is a pure function of time, so the whole field is one draw call with no state.
*/

const PARTICLE_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec4 aData; // lane, phase, speed, seed
layout(location = 1) in float aKind; // 0 incoming, 1 outgoing, 2 dust
uniform float uTime, uAspect, uDpr, uPointerOn;
uniform vec2 uNode, uPointer;
uniform vec4 uSpan; // incoming lanes y0..y1, outgoing lanes y0..y1
out vec3 vColor;
out float vAlpha;

vec2 bez(vec2 a, vec2 b, vec2 c, vec2 d, float t) {
  float u = 1.0 - t;
  return u * u * u * a + 3.0 * u * u * t * b + 3.0 * u * t * t * c + t * t * t * d;
}

void main() {
  float lane = aData.x, phase = aData.y, speed = aData.z, seed = aData.w;
  float t = fract(phase + uTime * speed);
  float vary = 0.55 + 0.45 * fract(seed * 91.7);
  vec2 p;
  float size;
  if (aKind < 0.5) {
    vec2 a = vec2(-0.12, mix(uSpan.x, uSpan.y, lane));
    vec2 d = uNode;
    vec2 b = vec2(mix(a.x, d.x, 0.42), a.y);
    vec2 c = vec2(mix(a.x, d.x, 0.74), mix(a.y, d.y, 0.9));
    p = bez(a, b, c, d, t);
    p.y += sin(t * 11.0 + seed * 6.283 + uTime * 0.7) * 0.01 * (1.0 - t);
    vColor = mix(vec3(0.33, 0.47, 1.0), vec3(0.86, 0.9, 1.0), smoothstep(0.55, 1.0, t));
    vAlpha = smoothstep(0.0, 0.18, t) * (0.28 + 0.72 * smoothstep(0.35, 1.0, t)) * vary;
    size = 1.3 + 2.0 * smoothstep(0.8, 1.0, t);
  } else if (aKind < 1.5) {
    vec2 a = uNode;
    vec2 d = vec2(uAspect + 0.12, mix(uSpan.z, uSpan.w, lane));
    vec2 b = vec2(mix(a.x, d.x, 0.32), mix(a.y, d.y, 0.1));
    vec2 c = vec2(mix(a.x, d.x, 0.58), d.y);
    p = bez(a, b, c, d, t);
    p.y += sin(t * 9.0 + seed * 6.283 - uTime * 0.9) * 0.006 * t;
    vColor = mix(vec3(1.0, 0.86, 0.76), vec3(1.0, 0.45, 0.24), smoothstep(0.0, 0.35, t));
    vAlpha = (1.0 - smoothstep(0.7, 1.0, t)) * (0.45 + 0.55 * (1.0 - t)) * vary;
    size = 1.2 + 1.6 * (1.0 - smoothstep(0.0, 0.25, t));
  } else {
    p = vec2(fract(seed * 7.13 + uTime * speed * 0.015) * (uAspect + 0.2) - 0.1, lane);
    vColor = vec3(0.62, 0.68, 0.85);
    vAlpha = 0.16 * vary;
    size = 1.0;
  }
  vec2 dp = p - uPointer;
  float fall = exp(-dot(dp, dp) * 55.0) * uPointerOn;
  p += normalize(dp + 1e-5) * 0.05 * fall;
  vAlpha *= 1.0 + fall * 1.5;
  gl_Position = vec4(p.x / uAspect * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  gl_PointSize = (size + fract(seed * 13.7) * 0.8) * uDpr;
}`;

const PARTICLE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
out vec4 o;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vAlpha;
  o = vec4(vColor * a, a);
}`;

const GLOW_FS = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uNodePx;
uniform float uScale, uTime;
out vec4 o;
void main() {
  vec2 d = (gl_FragCoord.xy - uNodePx) / uScale;
  float r = length(d);
  float core = 0.0016 / (r * r + 0.0016);
  float halo = exp(-r * 6.5) * 0.32;
  float pulse = 0.07 + 0.012 * sin(uTime * 1.4);
  float ring = exp(-pow((r - pulse) * 120.0, 2.0)) * 0.22;
  float ring2 = exp(-pow((r - pulse * 1.9) * 160.0, 2.0)) * 0.08;
  vec3 col = vec3(0.45, 0.6, 1.0) * (halo + ring + ring2) + vec3(1.0, 0.97, 0.94) * core;
  float a = clamp(halo + ring + ring2 + core, 0.0, 1.0);
  o = vec4(col, a);
}`;

export function mountHeroField(canvas: HTMLCanvasElement): boolean {
  const gl = getGL(canvas);
  if (!gl) return false;
  let particles: WebGLProgram, glow: WebGLProgram;
  try {
    particles = buildProgram(gl, PARTICLE_VS, PARTICLE_FS);
    glow = buildProgram(gl, FULLSCREEN_VS, GLOW_FS);
  } catch (err) {
    console.warn('Hero field unavailable:', err);
    return false;
  }

  const coarse = coarsePointer();
  const N = coarse ? 14000 : 34000;
  const data = new Float32Array(N * 5);
  const r = rng(2026);
  for (let i = 0; i < N; i++) {
    const kind = i < N * 0.68 ? 0 : i < N * 0.95 ? 1 : 2;
    const lanes = kind === 0 ? 18 : 7;
    const lane = kind === 2 ? r() : (Math.floor(r() * lanes) + 0.5) / lanes + (r() - 0.5) * (kind === 0 ? 0.014 : 0.01);
    const speed = kind === 2 ? 0.2 + r() * 0.5 : (0.045 + r() * 0.05) * (kind === 1 ? 1.3 : 1);
    data.set([lane, r(), speed, r(), kind], i * 5);
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
  gl.bindVertexArray(null);

  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const pu = {
    time: U(particles, 'uTime'), aspect: U(particles, 'uAspect'), dpr: U(particles, 'uDpr'),
    node: U(particles, 'uNode'), span: U(particles, 'uSpan'), pointer: U(particles, 'uPointer'), pointerOn: U(particles, 'uPointerOn'),
  };
  const gu = { node: U(glow, 'uNodePx'), scale: U(glow, 'uScale'), time: U(glow, 'uTime') };

  const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75);
  const pointer = { x: -9, y: -9, on: 0, target: 0 };
  addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (e.clientY > rect.bottom || e.pointerType === 'touch') return void (pointer.target = 0);
    pointer.x = ((e.clientX - rect.left) / rect.height);
    pointer.y = (e.clientY - rect.top) / rect.height;
    pointer.target = 1;
  }, { passive: true });

  let first = true;
  const draw = (time: number, dt: number) => {
    fitCanvas(canvas, dpr);
    const w = canvas.width, h = canvas.height, aspect = w / h;
    const wide = aspect >= 1;
    // on wide screens the system sits up and to the right, clear of the headline
    const node = wide ? [aspect * 0.83, 0.3] : [aspect * 0.5, 0.2];
    const span = wide ? [0.04, 0.86, 0.06, 0.6] : [0.02, 0.4, 0.06, 0.34];
    pointer.on += (pointer.target - pointer.on) * Math.min(1, dt * 4);

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    gl.useProgram(glow);
    gl.uniform2f(gu.node, (node[0] / aspect) * w, (1 - node[1]) * h);
    gl.uniform1f(gu.scale, h);
    gl.uniform1f(gu.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(particles);
    gl.uniform1f(pu.time, time);
    gl.uniform1f(pu.aspect, aspect);
    gl.uniform1f(pu.dpr, dpr);
    gl.uniform2f(pu.node, node[0], node[1]);
    gl.uniform4f(pu.span, span[0], span[1], span[2], span[3]);
    gl.uniform2f(pu.pointer, pointer.x, pointer.y);
    gl.uniform1f(pu.pointerOn, pointer.on);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.POINTS, 0, N);
    gl.bindVertexArray(null);

    if (first) {
      first = false;
      canvas.classList.add('ready');
    }
  };

  const still = prefersReducedMotion();
  const runner = animate(canvas, draw, { still, stillTime: 9 });
  new ResizeObserver(() => still && runner.redraw()).observe(canvas);
  return true;
}
