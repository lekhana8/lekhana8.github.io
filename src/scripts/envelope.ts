import { copyText } from './page';

for (const envelope of document.querySelectorAll<HTMLElement>('.envelope')) {
  const { email, done, failed } = envelope.dataset;
  const message = envelope.parentElement!.querySelector<HTMLElement>('[role=status]')!;
  let timer: ReturnType<typeof setTimeout>;
  envelope.addEventListener('click', async () => {
    clearTimeout(timer);
    envelope.classList.remove('copied');
    message.textContent = '';
    const copied = await copyText(email!);
    void envelope.offsetWidth; // lets the stamp land again on a second press
    envelope.classList.toggle('copied', copied);
    message.textContent = copied ? done! : failed!;
    message.classList.toggle('visually-hidden', copied); // the stamp already shows it
    if (!copied) return;
    timer = setTimeout(() => {
      envelope.classList.remove('copied');
      message.textContent = '';
    }, 4000);
  });
}
