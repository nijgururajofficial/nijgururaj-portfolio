/** Mounts the live pieces on case pages (black hole, TESS fold) only as they near the viewport. */

const whenNear = (el: Element, run: () => void) => {
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      run();
    }
  }, { rootMargin: '300px' });
  io.observe(el);
};

export function mountLive(root: ParentNode = document): void {
  root.querySelectorAll<HTMLCanvasElement>('.bh-canvas').forEach((c) =>
    whenNear(c, () =>
      import('../gl/blackHole').then((m) => {
        if (!m.mountBlackHole(c)) c.closest('.explore-viz, .stage')?.classList.add('no-gl');
      }),
    ),
  );

  root.querySelectorAll<HTMLCanvasElement>('.tess-canvas').forEach((c) =>
    whenNear(c, () => import('../viz/tessMorph').then((m) => m.mountTess(c, c.parentElement?.querySelector('.viz-toggle') ?? null))),
  );
}
