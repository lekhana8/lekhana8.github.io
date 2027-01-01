// Shared by the scripts that follow the page.

/** Matches when the visitor asked for less movement. */
export const still = matchMedia('(prefers-reduced-motion: reduce)');

/** Runs now, when the fonts are in, and at most once a frame while the page scrolls or changes size. */
export function follow(update: () => void) {
  let waiting = false;
  const later = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; update(); });
  };
  addEventListener('scroll', later, { passive: true });
  addEventListener('resize', later);
  still.addEventListener('change', later);
  document.fonts.ready.then(later);
  update();
}

export const shown = (element: Element) => element.getClientRects().length > 0;
export const between0and1 = (n: number) => Math.min(1, Math.max(0, n));

/** Slides the pen ring of a menu to one of its items, or hides it. */
export function moveRing(box: Element, to?: HTMLElement | null) {
  const ring = box.querySelector<HTMLElement>('.ring')!;
  if (!to) return ring.classList.remove('on');
  const first = !ring.classList.contains('on');
  if (first) ring.style.transition = 'none'; // it appears in place, and only slides from then on
  ring.style.transform = `translate(${to.offsetLeft}px, ${to.offsetTop + to.offsetHeight / 2 - 22}px) scaleX(${to.offsetWidth / 100})`;
  ring.classList.add('on');
  if (first) requestAnimationFrame(() => (ring.style.transition = ''));
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some browsers and embedded pages refuse that. The older way still works there.
    const field = document.createElement('textarea');
    const before = document.activeElement as HTMLElement | null;
    field.value = text;
    field.style.cssText = 'position: fixed; opacity: 0';
    document.body.append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { /* not allowed either */ }
    field.remove();
    before?.focus({ preventScroll: true });
    return copied;
  }
}
