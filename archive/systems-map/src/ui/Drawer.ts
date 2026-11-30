interface DrawerHooks {
  onOpen?(): void;
  onClose?(): void;
}

const setHash = (hash: string) => {
  try {
    history.replaceState(null, '', hash ? `#${hash}` : location.pathname + location.search);
  } catch {
    /* some embedded contexts refuse history changes */
  }
};

/** Case-study drawers: <dialog id="case-*">, opened by [data-case] links or a #case-* hash. */
export function initDrawers(hooks: DrawerHooks = {}): void {
  const html = document.documentElement;
  const dialogs = [...document.querySelectorAll<HTMLDialogElement>('dialog.drawer')];
  if (!dialogs.length) return;
  let openDialog: HTMLDialogElement | null = null;
  let returnTo: HTMLElement | null = null;

  const open = (id: string, trigger?: HTMLElement | null) => {
    const d = document.getElementById(`case-${id}`) as HTMLDialogElement | null;
    if (!d) return false;
    const prev = openDialog;
    openDialog = d;
    if (prev && prev !== d) prev.close();
    returnTo = trigger ?? (document.activeElement as HTMLElement | null);
    if (!d.open) d.showModal();
    d.scrollTop = 0;
    html.classList.add('drawer-open');
    setHash(`case-${id}`);
    hooks.onOpen?.();
    return true;
  };

  document.addEventListener('click', (e) => {
    const t = e.target as Element;
    const closer = t.closest('[data-close]');
    if (closer) {
      closer.closest('dialog')?.close();
      return;
    }
    const link = t.closest<HTMLElement>('[data-case]');
    if (link?.dataset.case && open(link.dataset.case, link)) e.preventDefault();
  });

  dialogs.forEach((d) => {
    d.addEventListener('close', () => {
      if (openDialog !== d) return;
      openDialog = null;
      html.classList.remove('drawer-open');
      setHash('');
      hooks.onClose?.();
      if (returnTo && document.contains(returnTo)) returnTo.focus({ preventScroll: true });
    });
    // A click on the dialog element itself, outside its box, is a click on the backdrop.
    d.addEventListener('click', (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  });

  const fromHash = () => {
    const m = /^#case-([a-z0-9-]+)$/.exec(location.hash);
    if (m) open(m[1]);
    else if (openDialog && !location.hash) openDialog.close();
  };
  addEventListener('hashchange', fromHash);
  fromHash();
}
