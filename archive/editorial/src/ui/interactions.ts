/** Small page behaviours: the nav, scroll reveals, card spotlights and the stack ticker. */

export function initNav(): void {
  const nav = document.querySelector<HTMLElement>('[data-nav]');
  if (!nav) return;
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  const menu = nav.querySelector<HTMLButtonElement>('.nav-menu');
  const setOpen = (open: boolean) => {
    nav.classList.toggle('open', open);
    menu?.setAttribute('aria-expanded', String(open));
  };
  menu?.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
  nav.querySelectorAll('.nav-links a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false));

  const links = [...nav.querySelectorAll<HTMLAnchorElement>('.nav-links a[href^="#"]')];
  const inView = new Set<string>();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) inView.add(e.target.id);
      else inView.delete(e.target.id);
    }
    // the last section in document order that crosses the middle band, or none (e.g. the hero)
    const current = links.map((a) => a.getAttribute('href')!.slice(1)).filter((id) => inView.has(id)).pop();
    links.forEach((a) => (current && a.getAttribute('href') === `#${current}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((a) => {
    const s = document.querySelector(a.getAttribute('href')!);
    if (s) io.observe(s);
  });
}

export function initReveal(): void {
  const items = document.querySelectorAll<HTMLElement>('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach((el) => io.observe(el));
}

/** A soft cobalt light that follows the pointer across cards. */
export function initSpotlight(): void {
  if (!matchMedia('(pointer: fine)').matches) return;
  addEventListener('pointermove', (e) => {
    const card = (e.target as Element | null)?.closest?.<HTMLElement>('.card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

/** Duplicates the ticker track so the marquee loops seamlessly. */
export function initTicker(): void {
  document.querySelectorAll<HTMLElement>('.ticker').forEach((t) => {
    const track = t.querySelector('.ticker-track');
    if (!track || t.children.length > 1) return;
    const clone = track.cloneNode(true) as HTMLElement;
    clone.setAttribute('aria-hidden', 'true');
    t.appendChild(clone);
  });
}
