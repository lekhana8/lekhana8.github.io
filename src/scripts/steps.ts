// A line grows down the steps, and fills each number as it gets there.
import { between0and1, follow, still } from './page';

for (const steps of document.querySelectorAll('[data-steps]')) {
  const line = steps.querySelector<HTMLElement>('.rail i')!;
  const all = [...steps.querySelectorAll('.step')];
  follow(() => {
    const { top, height } = steps.getBoundingClientRect();
    if (!height) return;
    const at = innerHeight * 0.62;
    line.style.transform = `scaleY(${still.matches ? 1 : between0and1((at - top) / height)})`;
    for (const step of all) step.classList.toggle('reached', still.matches || step.getBoundingClientRect().top + 20 < at);
  });
}
