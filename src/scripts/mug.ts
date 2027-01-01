// The steam writes "bye" when the mug comes on screen, and again when it is pressed.
const wave = (mug: Element) => {
  mug.classList.remove('waving');
  void (mug as HTMLElement).offsetWidth;
  mug.classList.add('waving');
};
const watcher = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    watcher.unobserve(target);
    wave(target);
  }
}, { rootMargin: '0px 0px -8% 0px' });

for (const mug of document.querySelectorAll('.mug')) {
  watcher.observe(mug);
  mug.addEventListener('click', () => wave(mug));
}
