// Pulls a tangle straight into "aha" as the page scrolls, and back again. The word
// is the drawing in the page; the tangle is a sum of waves, one point for each of its.
import { between0and1, follow, still } from './page';

for (const scene of document.querySelectorAll('.scribble')) {
  const path = scene.querySelector('path')!;
  const finished = path.getAttribute('d')!;
  const word = [...finished.matchAll(/Q(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const count = word.length;
  const { sin, cos } = Math;
  const tangle = word.map((_, i) => {
    const u = (i / count) * 6.28;
    return [
      170 + 215 * (sin(u * 7 + 0.0048) * 0.5 + sin(u * 4.3 + 4.7676) * 0.34 + sin(u * 11 + 1.8445) * 0.22),
      -70 + 165 * (cos(u * 6 + 3.0713) * 0.48 + sin(u * 9.1 + 4.2605) * 0.34 + cos(u * 3.1 + 1.5012) * 0.26),
    ];
  });

  let drawn = -1;
  const draw = (progress: number) => {
    if (Math.abs(progress - drawn) < 0.0006) return;
    drawn = progress;
    if (progress === 1) return path.setAttribute('d', finished);
    let d = '';
    let before: number[] = [];
    for (let i = 0; i < count; i++) {
      // The ends straighten first and the middle last.
      const fromEnd = 1 - Math.abs(i - count / 2) / (count / 2);
      const t = between0and1(progress * 1.55 - 0.55 * fromEnd);
      const eased = t * t * (3 - 2 * t);
      const point = [0, 1].map((axis) => tangle[i][axis] + (word[i][axis] - tangle[i][axis]) * eased);
      d += i ? `Q${[...before, (before[0] + point[0]) / 2, (before[1] + point[1]) / 2].map((n) => n.toFixed(1)).join(' ')}` : `M${point.map((n) => n.toFixed(1)).join(' ')}`;
      before = point;
    }
    path.setAttribute('d', d);
  };

  // From when the base line enters the screen until it is 40% of the way up.
  follow(() => {
    const { bottom, height } = scene.getBoundingClientRect();
    if (height) draw(still.matches ? 1 : between0and1((innerHeight - (bottom - 56)) / (innerHeight * 0.4)));
  });
}
