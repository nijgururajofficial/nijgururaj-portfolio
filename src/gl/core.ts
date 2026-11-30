/** A few WebGL2 helpers. No library: the page's two shaders don't need one. */

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarsePointer = () => matchMedia('(pointer: coarse)').matches;

export function getGL(canvas: HTMLCanvasElement, alpha = true): WebGL2RenderingContext | null {
  try {
    return canvas.getContext('webgl2', { alpha, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
}

export function buildProgram(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader compile failed');
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program link failed');
  return p;
}

/** Sizes the drawing buffer to the element's CSS size times `scale`. Returns true when it changed. */
export function fitCanvas(canvas: HTMLCanvasElement, scale: number): boolean {
  const w = Math.max(1, Math.round(canvas.clientWidth * scale));
  const h = Math.max(1, Math.round(canvas.clientHeight * scale));
  if (canvas.width === w && canvas.height === h) return false;
  canvas.width = w;
  canvas.height = h;
  return true;
}

/**
 * Calls draw(time, dt) every frame, but only while `el` is near the viewport and the tab
 * is visible. With `still`, draws a single frame at `stillTime` whenever it comes into view.
 */
export function animate(
  el: Element,
  draw: (time: number, dt: number) => void,
  opts: { still?: boolean; stillTime?: number } = {},
): { redraw(): void } {
  let visible = false;
  let raf = 0;
  let last = 0;
  let time = opts.stillTime ?? 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    draw(time, dt);
  };
  const start = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const sync = () => {
    if (opts.still) {
      if (visible) draw(time, 0);
      return;
    }
    if (visible && !document.hidden) start();
    else stop();
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    sync();
  }, { rootMargin: '120px' }).observe(el);
  document.addEventListener('visibilitychange', sync);
  return { redraw: () => draw(time, 0) };
}

/** A big triangle that covers the viewport; drawn with gl.drawArrays(gl.TRIANGLES, 0, 3). */
export const FULLSCREEN_VS = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0))[gl_VertexID];
  gl_Position = vec4(p, 0.0, 1.0);
}`;
