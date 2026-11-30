import { getGL, buildProgram, fitCanvas, animate, prefersReducedMotion, coarsePointer, FULLSCREEN_VS } from './core';

/*
  A live black hole. Each pixel's ray is integrated through the bent spacetime of a
  non-spinning (Schwarzschild) hole, using the standard trick of adding a -1.5·h²·r̂/r⁴
  term to straight-line motion. That gives the shadow, the photon ring, and the lensed far
  side of the disk arching over the top. Disk brightness includes Doppler beaming, so the
  side moving toward the camera is brighter and bluer.
*/

const fs = (steps: number) => /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uView; // yaw, pitch
out vec4 o;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

vec3 sky(vec3 d) {
  vec3 q = d * 210.0;
  vec3 i = floor(q);
  float h = hash(i);
  float s = step(0.9975, h) * smoothstep(0.45, 0.0, length(fract(q) - 0.5));
  vec3 c = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.85, 0.7), fract(h * 37.0)) * s * 2.2;
  float band = pow(1.0 - abs(dot(d, normalize(vec3(0.3, 1.0, 0.2)))), 5.0);
  c += vec3(0.05, 0.07, 0.16) * band;
  return c;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float yaw = uView.x, pitch = uView.y;
  vec3 ro = vec3(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)) * 24.0;
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  vec3 v = normalize(fw * 1.55 + rt * uv.x + up * uv.y);
  vec3 p = ro;
  vec3 h = cross(p, v);
  float h2 = dot(h, h);

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float rmin = 1e9;
  bool captured = false;
  for (int i = 0; i < ${steps}; i++) {
    float r2 = dot(p, p);
    float r = sqrt(r2);
    rmin = min(rmin, r);
    if (r < 1.0) { captured = true; break; }
    float dt = clamp(0.075 * r, 0.025, 1.0);
    vec3 np = p + v * dt;
    v += -1.5 * h2 * p / (r2 * r2 * r) * dt;
    if (p.y * np.y < 0.0) {
      vec3 q = mix(p, np, p.y / (p.y - np.y));
      float rq = length(q.xz);
      if (rq > 2.6 && rq < 10.5) {
        float ang = atan(q.z, q.x);
        float rot = ang + uTime * 1.9 / pow(rq, 1.5);
        float n = 0.62 + 0.22 * sin(rot * 2.0 + rq * 1.9) + 0.16 * sin(rot * 5.0 - rq * 3.1 + 1.7);
        float rings = 0.78 + 0.22 * sin(rq * 4.2 + n * 2.0);
        float temp = smoothstep(10.5, 2.6, rq);
        vec3 hot = mix(vec3(1.0, 0.42, 0.18), vec3(1.0, 0.93, 0.84), pow(temp, 1.6));
        vec3 tang = normalize(vec3(-q.z, 0.0, q.x));
        float dop = dot(tang, -normalize(v));
        float beam = pow(max(0.05, 1.0 + 0.6 * dop), 3.0);
        hot = mix(hot, vec3(0.58, 0.7, 1.0), clamp(dop, 0.0, 1.0) * 0.5 * temp);
        float dens = n * rings * smoothstep(2.6, 3.2, rq) * smoothstep(10.5, 6.5, rq);
        float a = clamp(dens * 0.95, 0.0, 1.0);
        col += (1.0 - alpha) * hot * beam * dens * 1.35 * a;
        alpha += (1.0 - alpha) * a;
        if (alpha > 0.985) break;
      }
    }
    p = np;
    if (r2 > 1600.0) break;
  }
  vec3 bg = captured ? vec3(0.0) : sky(normalize(v));
  if (!captured) bg += vec3(1.0, 0.78, 0.6) * exp(-pow((rmin - 1.56) * 9.0, 2.0)) * 0.55;
  col += (1.0 - alpha) * bg;
  col = 1.0 - exp(-col * 1.3);
  vec2 q = gl_FragCoord.xy / uRes - 0.5;
  col *= 1.0 - dot(q, q) * 0.9;
  o = vec4(pow(col, vec3(0.95)), 1.0);
}`;

export function mountBlackHole(canvas: HTMLCanvasElement): boolean {
  const gl = getGL(canvas, false);
  if (!gl) return false;
  const coarse = coarsePointer();
  let prog: WebGLProgram;
  try {
    prog = buildProgram(gl, FULLSCREEN_VS, fs(coarse ? 150 : 230));
  } catch (err) {
    console.warn('Black hole unavailable:', err);
    return false;
  }
  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uView = gl.getUniformLocation(prog, 'uView');
  const scale = Math.min(window.devicePixelRatio || 1, 2) * (coarse ? 0.4 : 0.62);

  const view = { yaw: 0.4, pitch: 0.17, ty: 0.4, tp: 0.17, drag: false, x: 0, y: 0, idle: 0 };
  canvas.addEventListener('pointerdown', (e) => {
    view.drag = true;
    view.x = e.clientX;
    view.y = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!view.drag) return;
    view.ty += (e.clientX - view.x) * 0.006;
    view.tp = Math.max(-0.02, Math.min(0.6, view.tp + (e.clientY - view.y) * 0.004));
    view.x = e.clientX;
    view.y = e.clientY;
    view.idle = 0;
    runner.redraw();
  });
  const end = () => (view.drag = false);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  let frame = 0;
  const draw = (time: number, dt: number) => {
    frame++;
    if (coarse && frame % 2 && dt) return; // 30 fps on phones
    fitCanvas(canvas, scale);
    view.idle += dt;
    if (!view.drag && view.idle > 2) view.ty += dt * 0.06;
    view.yaw += (view.ty - view.yaw) * Math.min(1, dt * 6 || 1);
    view.pitch += (view.tp - view.pitch) * Math.min(1, dt * 6 || 1);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, time);
    gl.uniform2f(uView, view.yaw, view.pitch);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const runner = animate(canvas, draw, { still: prefersReducedMotion(), stillTime: 4 });
  new ResizeObserver(() => runner.redraw()).observe(canvas);
  return true;
}
