import { marked, ruleList, tidy } from '../lib/tidy';
import { still } from './page';

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

for (const toy of document.querySelectorAll<HTMLElement>('[data-toy]')) {
  const words = JSON.parse(toy.dataset.toy!);
  const find = <T extends Element>(selector: string) => toy.querySelector<T>(selector)!;
  const field = find<HTMLElement>('.field');
  const input = find<HTMLInputElement>('input');
  const overlay = find<HTMLElement>('.marks');
  const list = find<HTMLElement>('.result ul');
  const status = find<HTMLElement>('[role=status]');
  const drawings = Object.fromEntries([...toy.querySelectorAll('template')].map((t) => [t.dataset.mark!, t.innerHTML]));
  let touched = false;
  let example = 0;

  /** Shrinks the handwriting until the name fits. */
  const fit = () => {
    const kept = overlay.innerHTML;
    field.style.setProperty('--fs', '38px');
    overlay.textContent = input.value;
    const size = (38 * (input.clientWidth - 12)) / (overlay.offsetWidth || 1);
    field.style.setProperty('--fs', `${Math.max(20, Math.min(38, size))}px`);
    overlay.innerHTML = kept;
  };

  const show = (name: string, rules: string[], wait: number, aloud: boolean) => {
    const old = find<HTMLElement>('.wipe');
    const next = old.cloneNode() as HTMLElement; // a new element, so that the drawing starts again
    next.style.setProperty('--d', `${wait}s`);
    next.innerHTML = `<b>${escape(name)}</b>`;
    old.replaceWith(next);
    list.innerHTML = ruleList(rules);
    if (aloud) status.textContent = rules.length ? `${words.tidied}: ${name}. ${rules.join(', ')}` : name;
  };

  const run = (aloud = true) => {
    toy.dataset.ran = '';
    const { name, rules, pieces } = tidy(input.value);
    fit();
    if (!name) {
      overlay.innerHTML = '';
      return show(words.empty, [], 0, aloud);
    }
    overlay.innerHTML = marked(pieces, drawings);
    show(name, rules.length ? rules.map((r) => words.rules[r]) : [words.already], 0.1 + pieces.filter((p) => p.kind).length * 0.11, aloud);
  };

  for (const event of ['pointerdown', 'focusin', 'input']) toy.addEventListener(event, () => (touched = true));
  input.addEventListener('input', () => {
    overlay.innerHTML = '';
    fit();
  });
  find('form').addEventListener('submit', (e) => {
    e.preventDefault();
    run();
  });
  find('.toy-borrow').addEventListener('click', () => {
    example = (example + 1) % words.examples.length;
    input.value = words.examples[example];
    run();
  });

  input.value = words.examples[0]; // a browser may have kept what was typed before
  addEventListener('resize', fit);
  // The first run is by itself and silent, and never once the box has been used.
  document.fonts.ready.then(() => {
    fit();
    setTimeout(() => touched || run(false), still.matches ? 0 : 1000);
  });
}
