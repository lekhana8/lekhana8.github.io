// Rings the place you are in, and moves out of the way while a post is read.
import { follow, moveRing, shown } from './page';

for (const menu of document.querySelectorAll<HTMLElement>('[data-menu]')) {
  const links = [...menu.querySelectorAll<HTMLElement>('[data-section]')];
  // On the home page the links lead to its sections, so the place changes with the scroll.
  const sections = menu.dataset.menu === 'sections' ? links.map((a) => document.getElementById(a.dataset.section!)!) : [];
  const post = menu.closest('[data-view], body')!.querySelector('.post-body');
  let last = scrollY;
  let travelled = 0;

  follow(() => {
    if (!shown(menu)) return;
    if (sections.length) {
      const here = sections.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.45);
      links.forEach((a, i) => (i === here ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
    }
    moveRing(menu, menu.querySelector<HTMLElement>('[aria-current]'));

    const moved = scrollY - last;
    last = scrollY;
    if (!post) return;
    travelled = moved * travelled > 0 ? travelled + moved : moved;
    if (scrollY < 200 || travelled < -24) menu.classList.remove('away');
    else if (travelled > 40 && !menu.contains(document.activeElement)) menu.classList.add('away');
  });
  menu.addEventListener('focusin', () => menu.classList.remove('away'));
}
