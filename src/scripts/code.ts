// A copy button on every code block. Only script adds it, in space already kept for it.
import { copyText } from './page';

for (const body of document.querySelectorAll<HTMLElement>('.post-body')) {
  const { copy, done, failed } = body.dataset;
  for (const block of body.querySelectorAll<HTMLElement>('.code')) {
    const name = block.dataset.name!;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy-button';
    button.textContent = copy!;
    const message = document.createElement('span');
    message.className = 'copy-message visually-hidden';
    message.setAttribute('role', 'status');
    let timer: ReturnType<typeof setTimeout>;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      message.textContent = '';
      const copied = await copyText(block.querySelector('pre')!.textContent!);
      message.textContent = copied ? done! : failed!;
      button.textContent = copied ? done! : copy!;
      block.dataset.name = copied ? name : failed!; // the message takes the place of the language
      timer = setTimeout(() => {
        button.textContent = copy!;
        block.dataset.name = name;
        message.textContent = '';
      }, copied ? 2000 : 5000);
    });
    block.append(button, message);
  }
}
