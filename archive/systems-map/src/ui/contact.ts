/** Copy-email button with a selection fallback where the clipboard is refused. */
export function initContact(): void {
  const btn = document.querySelector<HTMLButtonElement>('#copy-email');
  const email = document.querySelector<HTMLElement>('#email');
  const status = btn?.parentElement?.querySelector<HTMLElement>('.copy-status');
  if (!btn || !email || !status) return;
  btn.addEventListener('click', () => {
    const text = email.textContent?.trim() ?? '';
    const done = () => {
      status.textContent = 'Copied';
      setTimeout(() => (status.textContent = ''), 2200);
    };
    const fallback = () => {
      const range = document.createRange();
      range.selectNodeContents(email);
      const sel = getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      status.textContent = 'Selected. Press Ctrl+C or ⌘C to copy.';
    };
    try {
      navigator.clipboard.writeText(text).then(done, fallback);
    } catch {
      fallback();
    }
  });
}
