let taps = 0;
function countTimerTap() {
  if (++taps < 50) return;
  taps = 0;
  const dialog = document.createElement('dialog');
  dialog.lang = 'ru';
  dialog.setAttribute('aria-label', 'Жопа');
  dialog.style.cssText = 'position:fixed;inset:0;margin:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;border:0;background:radial-gradient(ellipse at center,#352067,#06091d 75%);overflow:hidden';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Жопа';
  close.setAttribute('aria-label', 'Закрыть');
  close.style.cssText = 'display:grid;place-items:center;width:100%;height:100%;padding:0;border:0;background:transparent;color:white;font:900 min(29vw,53vh)/1 system-ui;letter-spacing:-.04em;text-shadow:0 0 .4em #6577ff;cursor:pointer;touch-action:manipulation;user-select:none';
  dialog.append(close);
  dialog.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
export function tapDigits(event: { stopPropagation(): void }) {
  event.stopPropagation();
  countTimerTap();
}
