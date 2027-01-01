// Sections below the first screen fade in once, when they come up.
import { still } from './page';

if (!still.matches) {
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        watcher.unobserve(target);
        target.classList.replace('waiting', 'arriving');
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  for (const element of document.querySelectorAll('.arrives')) {
    if (element.getBoundingClientRect().top < innerHeight) continue; // already seen
    element.classList.add('waiting');
    watcher.observe(element);
  }
  // Something inside that takes the focus is never left unseen.
  addEventListener('focusin', (e) => (e.target as Element).closest('.waiting')?.classList.replace('waiting', 'arriving'));
  still.addEventListener('change', () => document.querySelectorAll('.waiting').forEach((e) => e.classList.remove('waiting')));
}
