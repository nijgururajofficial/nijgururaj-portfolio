/**
 * The letter on a scroll. It unrolls in a modal dialog, takes a letter, and sends it through
 * EmailJS using the same three settings the previous portfolio used (set in Vercel as
 * REACT_APP_EMAILJS_SERVICE_ID, _TEMPLATE_ID and _PUBLIC_KEY). If those are missing or the
 * send fails, the letter is handed to the visitor's own email app instead, so nothing is lost.
 */
const TO = 'nijgururaja12@gmail.com';
const SUBJECT = 'A letter from the atlas';
const DRAFT_KEY = 'atlas-letter-draft';
const cfg = {
  service: import.meta.env.REACT_APP_EMAILJS_SERVICE_ID,
  template: import.meta.env.REACT_APP_EMAILJS_TEMPLATE_ID,
  key: import.meta.env.REACT_APP_EMAILJS_PUBLIC_KEY,
};

const store = {
  get(): Record<string, string> {
    try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}'); } catch { return {}; }
  },
  set(v: Record<string, string>) {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(v)); } catch { /* private mode: no drafts */ }
  },
  clear() {
    try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* nothing to clear */ }
  },
};

export function initLetter(onToggle?: (open: boolean) => void): void {
  const dlg = document.querySelector<HTMLDialogElement>('#letter');
  if (!dlg) return;
  const form = dlg.querySelector<HTMLFormElement>('.lt-form')!;
  const paper = dlg.querySelector<HTMLElement>('.paper')!;
  const rod = dlg.querySelector<HTMLElement>('.rod-bottom')!;
  const status = dlg.querySelector<HTMLElement>('.lt-status')!;
  const sent = dlg.querySelector<HTMLElement>('.lt-sent')!;
  const wax = dlg.querySelector<HTMLButtonElement>('.wax')!;
  const msg = form.elements.namedItem('message') as HTMLTextAreaElement;
  const name = form.elements.namedItem('from_name') as HTMLInputElement;
  const email = form.elements.namedItem('from_email') as HTMLInputElement;
  const trap = form.elements.namedItem('company') as HTMLInputElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let opener: HTMLElement | null = null;
  let busy = false;

  // the paper unrolls from under the top rod while the bottom rod travels down with it
  const roll = async (open: boolean) => {
    if (reduce || typeof paper.animate !== 'function') return;
    const h = paper.offsetHeight;
    const opts: KeyframeAnimationOptions = { duration: open ? 950 : 560, easing: open ? 'cubic-bezier(0.2, 0.8, 0.2, 1)' : 'cubic-bezier(0.6, 0, 0.8, 0.4)', fill: 'both' };
    const p = [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }];
    const r = [{ transform: `translateY(${-h}px)` }, { transform: 'translateY(0)' }];
    if (!open) { p.reverse(); r.reverse(); }
    const a = paper.animate(p, opts);
    const b = rod.animate(r, opts);
    await a.finished.catch(() => undefined);
    if (open) { a.cancel(); b.cancel(); }
    return () => { a.cancel(); b.cancel(); };
  };

  const open = (from: HTMLElement | null) => {
    if (dlg.open) return;
    opener = from;
    const d = store.get();
    msg.value = d.message ?? msg.value;
    name.value = d.from_name ?? name.value;
    email.value = d.from_email ?? email.value;
    form.hidden = false;
    sent.hidden = true;
    status.textContent = '';
    dlg.showModal();
    onToggle?.(true);
    msg.focus({ preventScroll: true });
    void roll(true);
  };

  const close = async () => {
    if (!dlg.open) return;
    const undo = await roll(false);
    dlg.close();
    undo?.();
  };

  dlg.addEventListener('close', () => {
    onToggle?.(false);
    opener?.focus({ preventScroll: true });
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); void close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) void close(); });
  dlg.querySelectorAll<HTMLElement>('[data-close]').forEach((b) => b.addEventListener('click', () => void close()));
  document.querySelectorAll<HTMLElement>('[data-letter]').forEach((b) => b.addEventListener('click', () => open(b)));

  form.addEventListener('input', (e) => {
    (e.target as HTMLElement).removeAttribute('aria-invalid');
    store.set({ message: msg.value, from_name: name.value, from_email: email.value });
  });

  const mailto = () =>
    `mailto:${TO}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(`${msg.value.trim()}\n\n${name.value.trim()}`)}`;
  const fallback = (lead: string) => {
    status.replaceChildren(`${lead} `);
    const a = document.createElement('a');
    a.href = mailto();
    a.textContent = 'Send it from your email app instead.';
    status.append(a);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const problems: [HTMLInputElement | HTMLTextAreaElement, string][] = [];
    if (msg.value.trim().length < 10) problems.push([msg, 'The letter needs a few more words.']);
    if (!name.value.trim()) problems.push([name, 'Sign it with your name.']);
    if (!email.value.trim() || !email.checkValidity()) problems.push([email, 'Add an email address I can write back to.']);
    [msg, name, email].forEach((f) => f.removeAttribute('aria-invalid'));
    if (problems.length) {
      problems.forEach(([f]) => f.setAttribute('aria-invalid', 'true'));
      status.textContent = problems[0][1];
      problems[0][0].focus();
      return;
    }
    const done = () => {
      store.clear();
      sent.querySelector('[data-to]')!.textContent = email.value.trim();
      form.hidden = true;
      sent.hidden = false;
      form.reset();
      sent.querySelector<HTMLElement>('[data-close]')?.focus();
    };
    if (trap.value) { done(); return; } // a bot filled the hidden field: pretend all is well
    if (!cfg.service || !cfg.template || !cfg.key) {
      fallback('The letterbox isn’t connected on this copy of the site.');
      return;
    }
    busy = true;
    wax.disabled = true;
    wax.classList.add('stamping');
    status.textContent = 'Sealing…';
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          service_id: cfg.service,
          template_id: cfg.template,
          user_id: cfg.key,
          template_params: { from_name: name.value.trim(), from_email: email.value.trim(), subject: SUBJECT, message: msg.value.trim() },
        }),
      });
      if (!res.ok) throw new Error(`EmailJS ${res.status}`);
      status.textContent = '';
      done();
    } catch {
      fallback('The letter couldn’t be sent just now.');
    } finally {
      clearTimeout(timer);
      busy = false;
      wax.disabled = false;
      setTimeout(() => wax.classList.remove('stamping'), 700);
    }
  });
}
