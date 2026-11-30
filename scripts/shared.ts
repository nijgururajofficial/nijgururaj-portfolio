export const BASE = process.env.BASE ?? 'http://localhost:5173';

/** Launch flags that give headless Chromium a GPU-backed WebGL context where the OS allows it. */
export const GPU_ARGS = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=metal', '--enable-unsafe-swiftshader'];
