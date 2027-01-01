// Draws the 1200x630 sharing images and the site icons during a build, into a
// folder that git ignores. Pages in src/pages serve the ones that are needed.
// Each is drawn again only when something in it changed: words, colors, drawings or fonts.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { followsColors, placeDrawing, readColors } from './drawings.mjs';
import { iconFile, siteIcons } from './icons.mjs';
import { launch } from '../scripts/lib/browser.mjs';
import { readFrontMatter, readYaml } from '../scripts/lib/files.mjs';
import { newestFirst, toneAt } from '../src/lib/order.mjs';
import { penMarks } from '../src/lib/pen-marks.mjs';
import { typeset } from '../src/lib/typeset.mjs';
import { readPostFiles } from './post-rules.mjs';

const mime = { svg: 'image/svg+xml', png: 'image/png' };
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

export async function caseStudySlugs(root) {
  const dir = join(root, 'src/content/projects');
  const found = [];
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.md'))) {
    const data = await readFrontMatter(join(dir, name));
    if (data.caseStudy && !data.draft) found.push({ slug: name.replace(/\.md$/, ''), ...(data.study.card ?? { title: data.study.title }) });
  }
  return found;
}

/** Runs in the page: takes the largest size at which the title fits its space. */
function fitTitle() {
  const title = document.querySelector('.words h1');
  if (!title) return;
  const sizes = document.querySelector('.bare') ? [112, 104, 94, 84, 76, 66, 58, 50, 44] : [80, 76, 66, 58, 50, 44];
  const fits = () => title.scrollWidth <= title.clientWidth && title.scrollHeight <= 390;
  const tryAll = () => sizes.some((size) => ((title.style.fontSize = `${size}px`), fits()));
  if (tryAll()) return;
  title.classList.add('split'); // one enormous word
  tryAll();
}

export async function drawCards(root, out, { drafts }) {
  const read = (path) => readFile(join(root, path), 'utf8');
  const font = async (path) => `url(data:font/woff2;base64,${(await readFile(join(root, 'node_modules/@fontsource', path))).toString('base64')}) format("woff2")`;
  const colors = await read('src/styles/colors.css');
  const styles = `
@font-face { font-family: Gabarito; font-weight: 500; src: ${await font('gabarito/files/gabarito-latin-500-normal.woff2')}; }
@font-face { font-family: Gabarito; font-weight: 600; src: ${await font('gabarito/files/gabarito-latin-600-normal.woff2')}; }
@font-face { font-family: "Nanum Pen Script"; src: ${await font('nanum-pen-script/files/nanum-pen-script-latin-400-normal.woff2')}; }
${colors}${await read('src/styles/og-card.css')}`;

  const drawings = {};
  for (const name of ['hello', 'name-line', 'pen-underline', 'pen-ring', 'pen-strike']) drawings[name] = await read(`src/drawings/${name}.svg`);
  const draw = (name) => placeDrawing(drawings[name], '', 'preserveAspectRatio="none"');

  const { name, hello } = await readYaml(join(root, 'src/content/profile.yaml'));
  const writing = await readYaml(join(root, 'src/content/writing.yaml'));
  const by = `<p class="by">${escape(name)}</p>`;
  // No line break inside a word like Face-to-Face.
  const title = (text) => `<h1>${escape(typeset(text)).replace(/\S*-\S*/g, '<span class="keep">$&</span>')}</h1>`;
  const plain = (text, tone = 'tone-3') => `<main class="post bare ${tone}"><div class="words">${title(text)}${by}</div></main>`;

  const images = [
    {
      card: 'home',
      body: `<main class="home"><div class="greeting">${placeDrawing(drawings.hello, '')}</div><h1>${hello.before ? `${escape(hello.before)} ` : ''}<span class="pen">${escape(hello.name)}${draw('name-line')}</span></h1>${hello.role ? `<p class="role">${escape(hello.role)}</p>` : ''}</main>`,
    },
    { card: 'writing', body: plain(writing.title) },
  ];
  for (const s of await caseStudySlugs(root))
    images.push({ card: s.slug, body: s.before ? `<main class="study"><h1>${escape(s.title)}</h1><div class="slip"><p class="before">${penMarks(s.before, draw)}</p><p class="after">${escape(s.after)}</p></div></main>` : plain(s.title) });

  const posts = (await readPostFiles(root)).filter((p) => p.data && (!p.data.draft || drafts)).map((p) => ({ ...p, id: p.slug, data: { ...p.data, date: String(p.data.date) } }));
  for (const [i, post] of posts.sort(newestFirst).entries()) {
    const { cover } = post.data;
    const words = post.data.shortTitle ?? post.data.title;
    const file = cover && join(dirname(post.file), cover);
    const svg = cover?.endsWith('.svg') && (await readFile(file, 'utf8'));
    const picture = svg && followsColors(svg) ? placeDrawing(svg, '') : cover && `<img alt="" src="data:${mime[cover.split('.').pop()]};base64,${(await readFile(file)).toString('base64')}">`;
    images.push({ card: post.slug, body: cover ? `<main class="post"><div class="words">${title(words)}${by}</div><div class="cover ${toneAt(i)}">${picture}</div></main>` : plain(words, toneAt(i)) });
  }

  const jobs = images.map(({ card, body }) => {
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Sharing image</title><style>${styles}</style>${body}</html>`;
    return {
      file: `${card}.png`,
      source: html,
      async make(page) {
        await page.setViewportSize({ width: 1200, height: 630 });
        await page.setContent(html);
        await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
        await page.evaluate(fitTitle);
        return page.screenshot();
      },
    };
  });
  const icons = siteIcons(readColors(colors));
  for (const [file, pictures] of [['apple-touch-icon.png', [[icons.phone, 180]]], ['favicon.ico', [[icons.tiny, 16], [icons.normal, 32]]]])
    jobs.push({
      file,
      source: JSON.stringify(pictures),
      async make(page) {
        const drawn = [];
        for (const [svg, size] of pictures) {
          await page.setViewportSize({ width: size, height: size });
          await page.setContent(`<body style="margin:0">${svg.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block" `)}`);
          drawn.push([size, await page.screenshot({ omitBackground: true })]);
        }
        return file.endsWith('.ico') ? iconFile(drawn) : drawn[0][1];
      },
    });

  await mkdir(out, { recursive: true });
  const waiting = [];
  for (const job of jobs) {
    const key = createHash('sha256').update(job.source).digest('hex');
    const keyFile = join(out, `${job.file}.key`);
    const fresh = existsSync(join(out, job.file)) && existsSync(keyFile) && (await readFile(keyFile, 'utf8')) === key;
    if (!fresh) waiting.push({ ...job, key, keyFile });
  }
  if (!waiting.length) return 0;

  const browser = await launch();
  try {
    const page = await browser.newPage();
    for (const { file, make, key, keyFile } of waiting) {
      await writeFile(join(out, file), await make(page));
      await writeFile(keyFile, key);
    }
  } finally {
    await browser.close();
  }
  return waiting.length;
}
