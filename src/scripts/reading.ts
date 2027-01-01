// The line across the top grows with how far the post has been read.
import { between0and1, follow } from './page';

for (const line of document.querySelectorAll<HTMLElement>('.reading-line')) {
  const body = line.parentElement!.querySelector('.post-body')!;
  follow(() => {
    const { top, height } = body.getBoundingClientRect();
    if (height) line.style.transform = `scaleX(${between0and1((innerHeight * 0.6 - top) / height)})`;
  });
}
