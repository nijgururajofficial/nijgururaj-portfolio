import type { ScrollDirector } from '../scroll/ScrollDirector';

interface HudHooks {
  onJump(i: number): void;
  onToggleRead(): void;
}

/** Realm rail, mobile pill, nav highlighting and jump links. */
export class Hud {
  private railLinks: HTMLAnchorElement[];
  private navLinks: HTMLAnchorElement[];
  private pillNow: HTMLElement | null;
  private pillBtns: HTMLButtonElement[];
  readonly toggle: HTMLButtonElement | null;
  private director: ScrollDirector;

  constructor(director: ScrollDirector, hooks: HudHooks) {
    this.director = director;
    this.railLinks = [...document.querySelectorAll<HTMLAnchorElement>('.rail a[data-jump]')];
    this.navLinks = [...document.querySelectorAll<HTMLAnchorElement>('.hud-nav a[data-jump]')];
    this.pillNow = document.querySelector('.pill-now');
    this.pillBtns = [...document.querySelectorAll<HTMLButtonElement>('.pill-btn')];
    this.toggle = document.querySelector<HTMLButtonElement>('#read-toggle');

    document.addEventListener('click', (e) => {
      const link = (e.target as Element).closest<HTMLElement>('[data-jump]');
      if (!link || !document.documentElement.classList.contains('map')) return;
      e.preventDefault();
      hooks.onJump(Number(link.dataset.jump));
    });
    this.pillBtns.forEach((b) =>
      b.addEventListener('click', () => hooks.onJump(this.director.current + Number(b.dataset.step))),
    );
    this.toggle?.addEventListener('click', () => hooks.onToggleRead());
    director.onRealm((i) => this.setCurrent(i));
  }

  setReadPressed(read: boolean): void {
    if (!this.toggle) return;
    this.toggle.setAttribute('aria-pressed', String(read));
    this.toggle.title = read ? 'Switch back to the map' : 'Switch to a plain reading layout';
  }

  showToggle(show: boolean): void {
    if (this.toggle) this.toggle.hidden = !show;
  }

  private setCurrent(i: number): void {
    const last = this.director.count - 1;
    this.railLinks.forEach((a) => {
      if (Number(a.dataset.jump) === i) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
    });
    const navFor = i <= 0 ? -1 : i <= 2 ? 1 : i;
    this.navLinks.forEach((a) => {
      if (Number(a.dataset.jump) === navFor) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    if (this.pillNow) this.pillNow.textContent = `${String(i).padStart(2, '0')} / ${String(last).padStart(2, '0')}`;
    if (this.pillBtns[0]) this.pillBtns[0].disabled = i <= 0;
    if (this.pillBtns[1]) this.pillBtns[1].disabled = i >= last;
  }
}
