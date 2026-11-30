import { FlowDiagram } from './engine';
import { SPECS } from './specs';

/**
 * Renders every [data-diagram] in `root`. Inside a card, numbered points ([data-for] list
 * items with data-part) and diagram nodes highlight each other.
 */
export function mountDiagrams(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-diagram]').forEach((host) => {
    const name = host.dataset.diagram!;
    const spec = SPECS[name];
    if (!spec || host.querySelector('svg')) return;
    const compact = Boolean(host.closest('.tile'));
    const d = new FlowDiagram(host, spec, compact);
    const scope = host.closest('article, .case') ?? document;
    const points = [...scope.querySelectorAll<HTMLElement>(`[data-for="${name}"] [data-part]`)];
    points.forEach((li) => {
      const part = Number(li.dataset.part);
      li.addEventListener('pointerenter', () => d.focus(part));
      li.addEventListener('pointerleave', () => d.focus(null));
    });
    d.onHover = (part) => points.forEach((li) => li.classList.toggle('is-active', Number(li.dataset.part) === part));
    const edge = () => {
      const scrolls = host.scrollWidth > host.clientWidth + 2;
      host.classList.toggle('scrolls', scrolls);
      // a region that scrolls sideways must be reachable from the keyboard
      if (scrolls) host.tabIndex = 0;
      else host.removeAttribute('tabindex');
      host.classList.toggle('at-end', host.scrollLeft + host.clientWidth >= host.scrollWidth - 4);
    };
    host.addEventListener('scroll', edge, { passive: true });
    new ResizeObserver(edge).observe(host);
  });
}
