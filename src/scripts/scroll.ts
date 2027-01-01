// Eases the mouse wheel. It loads after the page can be read, never for touch, and
// never when less movement is asked for. Keys and the scrollbar stay the browser's own.
import { still } from './page';

if (matchMedia('(hover: hover) and (pointer: fine)').matches && !still.matches) {
  const start = async () => {
    const { default: Lenis } = await import('lenis');
    const lenis = new Lenis({ lerp: 0.09, anchors: true, autoRaf: true });
    still.addEventListener('change', () => lenis.destroy(), { once: true });
  };
  if (document.readyState === 'complete') start();
  else addEventListener('load', start, { once: true });
}
