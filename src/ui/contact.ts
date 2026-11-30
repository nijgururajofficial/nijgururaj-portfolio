/** Copy-email buttons, with a selection fallback where the clipboard is refused. */
export function initContact(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('.email-row').forEach((row) => {
    const btn = row.querySelector<HTMLButtonElement>('.copy-btn');
    const email = row.querySelector<HTMLElement>('.email');
    const status = row.querySelector<HTMLElement>('.copy-status');
    if (!btn || !email || !status) return;
    btn.setAttribute('aria-label', `Copy the email address ${email.textContent?.trim() ?? ''}`);
    let timer = 0;
    btn.addEventListener('click', () => {
      const text = email.textContent?.trim() ?? '';
      const done = () => {
        status.textContent = 'Copied';
        clearTimeout(timer);
        timer = window.setTimeout(() => (status.textContent = ''), 2200);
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
  });
}
