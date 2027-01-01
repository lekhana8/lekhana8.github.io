// Folds every built page into one self-contained HTML file, for a private preview
// that cannot follow links between files. Each page becomes a view, and links
// between pages become #links. The site's own scripts come along, each run once for
// the whole file. A "resize" event tells them when another view is shown.
// Usage: node scripts/build-preview.mjs [built folder] [output folder]
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { parse } from 'node-html-parser';
import { rolldown } from 'rolldown';
import { walk } from './lib/files.mjs';

const dist = process.argv[2] ?? 'dist';
const out = process.argv[3] ?? 'dist-preview';
const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const dataUri = async (path) => `data:${mime[extname(path)]};base64,${(await readFile(join(dist, path))).toString('base64')}`;

/** Joins a built script with everything it imports, so that it needs no other file. */
async function bundle(code) {
  const bundled = await rolldown({
    input: 'entry',
    onwarn: (warning, warn) => warning.code === 'EMPTY_IMPORT_META' || warn(warning),
    plugins: [{
      name: 'built-site',
      resolveId: (id) => (id === 'entry' ? '\0entry' : id.startsWith('/') && existsSync(join(dist, id)) ? join(process.cwd(), dist, id) : null),
      load: (id) => (id === '\0entry' ? code : null),
    }],
  });
  const { output } = await bundled.generate({ format: 'iife', minify: true, codeSplitting: false });
  return output[0].code.replaceAll('</script', '<\\/script');
}

const routes = (await walk(dist)).filter((f) => f.endsWith('index.html')).map((f) => '/' + relative(dist, f).replace(/index\.html$/, '')).sort().concat('/404.html');
const key = (route) => (route === '/' ? 'home' : `page-${route.split('/').filter(Boolean).join('-').replace('.html', '')}`);
const styles = new Set();
const scripts = new Set();
const views = [];

for (const route of routes) {
  const doc = parse(await readFile(join(dist, route.endsWith('/') ? join(route, 'index.html') : route), 'utf8'));
  for (const el of doc.querySelectorAll('style, link[rel=stylesheet]'))
    styles.add(el.rawTagName === 'style' ? el.text : await readFile(join(dist, el.getAttribute('href')), 'utf8'));
  for (const el of doc.querySelectorAll('script')) {
    const src = el.getAttribute('src');
    if (/json/.test(el.getAttribute('type') ?? '')) continue;
    if (src && !src.startsWith('/')) throw new Error(`${route} loads an outside script: ${src}`);
    scripts.add(src ? `import ${JSON.stringify(src)};` : el.text);
    el.remove();
  }

  // Ids stay as they are on the home page and get a prefix elsewhere, so they never clash.
  const own = (id) => (route === '/' ? id : `${key(route)}--${id}`);
  for (const el of doc.querySelectorAll('[id]')) el.setAttribute('id', own(el.id));
  for (const name of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for'])
    for (const el of doc.querySelectorAll(`[${name}]`)) el.setAttribute(name, el.getAttribute(name).split(' ').map(own).join(' '));
  for (const el of doc.querySelectorAll('a[href]')) {
    const href = el.getAttribute('href');
    if (/^(https?|mailto):/.test(href)) continue;
    const url = new URL(href, `https://site.invalid${route}`);
    if (url.pathname === '/rss.xml') { el.parentNode.remove(); continue; } // one file has no feed
    if (!routes.includes(url.pathname)) throw new Error(`${route} links to ${href}, which the preview does not hold`);
    const id = url.hash.slice(1);
    el.setAttribute('href', '#' + (id ? (url.pathname === '/' ? id : `${key(url.pathname)}--${id}`) : key(url.pathname)));
  }
  for (const el of doc.querySelectorAll('img[src]')) {
    el.setAttribute('src', await dataUri(el.getAttribute('src')));
    el.removeAttribute('srcset');
  }
  views.push({ route, key: key(route), title: doc.querySelector('title').text, body: doc.querySelector('body').innerHTML });
}

let css = [...styles].join('\n');
for (const [whole, path] of css.matchAll(/url\(["']?(\/[^"')]+)["']?\)/g))
  if (existsSync(join(dist, path))) css = css.replaceAll(whole, `url(${await dataUri(path)})`);

const bundles = await Promise.all([...scripts].map(bundle));
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Portfolio preview</title>
<style>${css}
[data-view][hidden] { display: none !important; }</style>
</head>
<body>
${views.map((v) => `<div data-view="${v.key}" data-title="${v.title}"${v.route === '/' ? '' : ' hidden'}>${v.body}</div>`).join('\n')}
<script>
{
  const views = [...document.querySelectorAll('[data-view]')];
  const show = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    const view = views.find((v) => v.dataset.view === id) ?? target?.closest('[data-view]') ?? (id ? views.at(-1) : views[0]); // a wrong #link shows the page for wrong addresses
    for (const v of views) v.hidden = v !== view;
    document.title = view.dataset.title;
    if (target) target.scrollIntoView();
    else scrollTo(0, 0);
    dispatchEvent(new Event('resize'));
  };
  addEventListener('hashchange', show);
  show();
}
</script>${bundles.map((b) => `\n<script type="module">${b}</script>`).join('')}
</body>
</html>
`;
await mkdir(out, { recursive: true });
await writeFile(join(out, 'index.html'), html);
console.log(`${out}/index.html: ${views.length} pages, ${scripts.size} scripts, ${Math.round(html.length / 1024)} KB`);
