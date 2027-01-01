// Checks that read the built HTML of every page.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readYaml, walk } from '../lib/files.mjs';
import { readColors } from '../../integrations/drawings.mjs';
import { plain, postRoute } from '../lib/site.mjs';

export function pageChecks({ builds, external }) {
  const checks = {};
  const everyPage = () =>
    builds.flatMap((b) => [...b.docs].map(([route, doc]) => ({ ...b, route, doc, where: `${b.label}${route}` })));

  checks['sharing'] = async () => {
    const problems = [];
    for (const { dist, docs, pages, label, posts } of builds) {
      const seen = { title: new Map(), description: new Map() };
      const newest = docs.get('/').querySelector('.newest a');
      if (newest && posts.length && plain(newest.text) !== plain(posts[0].data.shortTitle ?? posts[0].data.title)) problems.push(`${label}/ names the newest post "${newest.text}"`);
      for (const route of pages) {
        const say = (text) => problems.push(`${label}${route} ${text}`);
        const doc = docs.get(route);
        const meta = (key) => doc.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.getAttribute('content');
        const title = doc.querySelector('title')?.text;
        const description = meta('description');
        for (const [kind, value] of [['title', title], ['description', description]]) {
          if (!value) say(`has no ${kind}`);
          else if (seen[kind].has(value)) say(`repeats the ${kind} of ${seen[kind].get(value)}`);
          seen[kind].set(value, route);
        }
        if (title?.length >= 60) say(`has a title of ${title.length} characters, limit 59`);
        if (description?.length >= 155) say(`has a description of ${description.length} characters, limit 154`);
        const post = posts.find((p) => postRoute(p.slug) === route);
        const canonical = doc.querySelector('link[rel=canonical]')?.getAttribute('href');
        if (post?.data.canonical ? canonical !== post.data.canonical : !canonical?.startsWith('https://') || new URL(canonical).pathname !== route) say(`canonical is ${canonical}`);
        if (meta('og:url') !== canonical) say('og:url is not the canonical address');
        for (const key of ['og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'og:type', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'author'])
          if (!meta(key)) say(`has no ${key}`);
        for (const key of ['og:image', 'twitter:image']) {
          const image = meta(key);
          if (!image) continue;
          if (!image.startsWith('https://')) { say(`${key} is not absolute`); continue; }
          const file = join(dist, new URL(image).pathname);
          if (!existsSync(file)) { say(`${key} does not exist: ${new URL(image).pathname}`); continue; }
          const png = await readFile(file);
          const size = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
          if (size !== '1200x630') say(`${key} is ${size}, not 1200x630`);
        }
        if (!doc.querySelector('link[rel=alternate][type="application/rss+xml"][href="/rss.xml"]')) say('does not point to the feed');

        if (!post) {
          if (meta('og:type') !== 'website') say(`og:type is ${meta('og:type')}`);
          continue;
        }
        const { data } = post;
        const short = data.shortTitle ?? data.title;
        if (plain(title) !== plain(short)) say(`has the title "${title}", not "${short}"`);
        const wanted = { 'og:type': 'article', 'og:title': short, 'twitter:title': short, 'article:published_time': String(data.date), 'article:modified_time': data.updated && String(data.updated), 'og:description': data.summary, robots: data.draft ? 'noindex' : undefined };
        for (const [key, value] of Object.entries(wanted)) if ((value === undefined ? meta(key) : plain(meta(key))) !== (value && plain(value))) say(`${key} is ${meta(key)}, not ${value}`);
        if (!meta('og:image')?.endsWith(`/og/${post.slug}.png`)) say('does not use its own sharing image');
        let ld;
        try { ld = JSON.parse(doc.querySelector('script[type="application/ld+json"]').text); } catch { say('has no valid JSON-LD'); continue; }
        const facts = { '@type': 'BlogPosting', headline: data.title, description: data.summary, datePublished: String(data.date), dateModified: String(data.updated ?? data.date), image: meta('og:image'), url: canonical, mainEntityOfPage: canonical };
        for (const [key, value] of Object.entries(facts)) if (plain(ld[key]) !== plain(value)) say(`JSON-LD ${key} is ${ld[key]}, not ${value}`);
        if (ld.author?.name !== meta('author')) say('JSON-LD names another author');
        if (plain(doc.querySelector('h1')?.text) !== plain(data.title)) say('JSON-LD headline is not the heading on the page');
      }
    }
    return { problems, note: `${builds.map((b) => b.pages.length).join(' + ')} pages` };
  };

  // Every color lives in one file, so that changing the set means changing that file.
  checks['colors'] = async () => {
    const problems = [];
    const named = 'white|black|red|blue|green|yellow|orange|purple|pink|gray|grey|brown|teal|navy|gold|silver|beige|ivory|coral|salmon|crimson|tomato|lime|olive|maroon|aqua|cyan|magenta|violet|indigo';
    const color = new RegExp(`#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\\w-])|\\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix)a?\\(|(?:color|background|fill|stroke|border|outline|shadow)[\\w-]*\\s*[:=]\\s*["']?[^;"'}]*\\b(?:${named})\\b`, 'i');
    const files = [...(await walk('src')), ...(await walk('integrations'))].filter((f) => /\.(css|astro|ts|js|mjs|svg|yaml|md)$/.test(f) && f !== 'src/styles/colors.css');
    for (const f of files) {
      const text = await readFile(f, 'utf8');
      // An ordinary picture in a content folder keeps its own colors, and code in a post may show any.
      if (f.startsWith('src/content/') && (!f.endsWith('.svg') || !text.includes('var(--'))) continue;
      text.split('\n').forEach((line, i) => { const hit = line.match(color); if (hit) problems.push(`${f}:${i + 1} writes a color: ${hit[0]}`); });
    }
    const known = readColors(await readFile('src/styles/colors.css', 'utf8'));
    for (const [name, value] of Object.entries(known)) if (!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value)) problems.push(`colors.css: --${name} is not written as #rrggbb`);
    // A drawing's words get their font from a class, so each one needs a rule.
    const css = await readFile('src/styles/site.css', 'utf8');
    for (const f of files.filter((f) => f.endsWith('.svg')))
      for (const [, names] of (await readFile(f, 'utf8')).matchAll(/<(?:text|tspan|g)\b[^>]*\sclass="([^"]+)"/g))
        for (const name of names.split(' ')) if (!['f', 'a', 'st'].includes(name) && !new RegExp(`\\.${name}\\b`).test(css)) problems.push(`${f} uses the class "${name}", which site.css does not have`);
    return { problems, note: `${Object.keys(known).length} names, ${files.length} files` };
  };

  // Every pair of text and background the design uses.
  checks['contrast'] = async () => {
    const problems = [];
    const c = readColors(await readFile('src/styles/colors.css', 'utf8'));
    const pairs = [
      ...['paper', 'band', 'band2', 'tint', 'nav', 'card', 'block', 'sheet'].map((b) => ['ink', b, 4.5]),
      ...['paper', 'band', 'band2', 'card'].map((b) => ['soft', b, 4.5]),
      ...['paper', 'nav', 'band', 'card'].map((b) => ['pen', b, 4.5]),
      ...['paper', 'band', 'band2', 'tint', 'nav', 'card', 'block', 'sheet', 'c1', 'c2', 'c3'].map((b) => ['mark', b, 3]),
      ...['c1', 'c2', 'c3'].map((b) => ['line', b, 4.5]),
      ...['code-text', 'code-name', 'code-comment', 'code-keyword', 'code-string', 'code-number', 'code-function'].map((t) => [t, 'code', 4.5]),
      ['on', 'btn', 4.5], ['chip', 'block', 4.5], ['paper', 'ink', 4.5], ['btn', 'band', 1.4],
    ];
    const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    let lowest = 99;
    for (const [text, back, limit] of pairs) {
      if (!c[text] || !c[back]) { problems.push(`colors.css has no --${c[text] ? back : text}`); continue; }
      const [a, b] = [light(c[text]), light(c[back])].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      if (limit === 4.5) lowest = Math.min(lowest, ratio);
      if (ratio < limit) problems.push(`--${text} on --${back} has a contrast of ${ratio.toFixed(2)}, needs ${limit}`);
    }
    return { problems, note: `${pairs.length} pairs, lowest for text ${lowest.toFixed(2)}` };
  };

  checks['alt-text'] = async () => {
    const problems = [];
    let count = 0;
    for (const { doc, where } of everyPage()) {
      for (const drawing of doc.querySelectorAll('svg.drawing')) {
        count++;
        const label = drawing.getAttribute('aria-label')?.trim();
        const inList = drawing.closest('.post-entry, [data-decorative]');
        if (inList ? drawing.getAttribute('aria-hidden') !== 'true' : drawing.getAttribute('role') !== 'img' || !label) problems.push(`${where} a drawing ${inList ? 'beside its words should be hidden from screen readers' : 'has no description'}`);
        if (!drawing.getAttribute('width') || !drawing.getAttribute('height')) problems.push(`${where} has a drawing with no size`);
      }
      for (const image of doc.querySelectorAll('img')) {
        count++;
        const alt = image.getAttribute('alt');
        const inList = image.closest('.post-entry');
        if (alt == null) problems.push(`${where} has a picture with no alt: ${image.getAttribute('src')}`);
        else if (inList && alt) problems.push(`${where} a cover beside its title should have an empty alt`);
        else if (!inList && !alt.trim()) problems.push(`${where} has a picture with no description: ${image.getAttribute('src')}`);
        if (!image.getAttribute('width') || !image.getAttribute('height')) problems.push(`${where} has a picture with no size, so the page will jump: ${image.getAttribute('src')}`);
      }
    }
    return { problems, note: `${count} pictures` };
  };

  checks['links'] = async () => {
    const problems = [];
    let internal = 0;
    for (const { dist, docs, route, doc, where } of everyPage()) {
      for (const el of doc.querySelectorAll('[href], [src]')) {
        const raw = el.getAttribute('href') ?? el.getAttribute('src');
        if (el.rawTagName === 'link' && el.getAttribute('rel') === 'canonical') continue; // sharing checks it
        if (raw.startsWith('mailto:')) {
          if (!/^mailto:[^@\s]+@[^@\s?]+\.[a-z]+(\?[\w=&%.~!'()*-]+)?$/i.test(raw)) problems.push(`${where} bad email link`);
          external.add(raw);
          continue;
        }
        const url = new URL(raw, `https://site.invalid${route}`);
        if (url.host !== 'site.invalid') {
          if (url.protocol !== 'https:') problems.push(`${where} links to a non-https address: ${raw}`);
          external.add(raw);
          continue;
        }
        internal++;
        const target = url.pathname;
        if (docs.has(target)) {
          if (url.hash && !docs.get(target).getElementById(url.hash.slice(1))) problems.push(`${where} links to a missing section: ${raw}`);
        } else if (!existsSync(join(dist, target)) || target.endsWith('/')) problems.push(`${where} has a broken link: ${raw}`);
      }
    }
    return { problems, note: `${internal} internal links, ${external.size} external links to click by hand` };
  };

  checks['placeholders'] = async () => {
    const problems = [];
    const gap = /\[(ADD|Lekhana|name|link|date|number)\b[^\]\n]*\](?!\()|\bTODO\b|\bTBD\b|\bFIXME\b|lorem ipsum|placeholder|coming soon|example\.com|\bundefined\b|\bNaN\b|\[object /i;
    // Lines that belong to a writer's draft file and not to the page.
    const draftLine = /^\W*(sources?|one point|gaps?|reviewer notes?|notes? for \w+)\W*:|^#+\s*(sources?|gaps?|one point|reviewer notes?)\s*$|<!--/im;
    for (const { doc, where } of everyPage()) {
      const body = doc.querySelector('body').clone();
      body.querySelectorAll('pre, code, script').forEach((e) => e.remove()); // code may hold any of these on purpose
      const hit = (body.text + ' ' + doc.querySelectorAll('meta').map((m) => m.getAttribute('content')).join(' ')).match(gap);
      if (hit) problems.push(`${where} contains "${hit[0]}"`);
    }
    for (const f of (await walk('src/content')).filter((f) => /\.(md|yaml)$/.test(f))) {
      const text = (await readFile(f, 'utf8')).replace(/^(`{3,})[\s\S]*?^\1/gm, '').replace(/`[^`\n]*`/g, '');
      const hit = text.match(gap) ?? text.match(draftLine);
      if (hit) problems.push(`${f} contains "${hit[0].trim()}"`);
    }
    return { problems };
  };

  checks['contact-details'] = async () => {
    const problems = [];
    const { email } = await readYaml('src/content/profile.yaml');
    for (const { doc, where } of everyPage()) {
      const html = doc.toString();
      for (const found of html.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [])
        if (found !== email) problems.push(`${where} shows an email that is not the one in profile.yaml`);
      if (/tel:|\+\d[\d ()-]{8,}\d/.test(html)) problems.push(`${where} seems to show a phone number`);
    }
    return { problems };
  };

  checks['private-terms'] = async () => {
    const list = process.env.DENYLIST_FILE;
    if (!list || !existsSync(list))
      return { skipped: true, note: 'SKIPPED: no private term list. Set DENYLIST_FILE and run again before any release' };
    const terms = (await readFile(list, 'utf8')).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const problems = [];
    const scanned = (await walk('.')).filter((f) => !/\.(png|jpg|webp|woff2|ico)$/.test(f));
    for (const f of scanned) {
      const text = `${f}\n${await readFile(f, 'utf8')}`;
      // Report the line of the list, not the term, so that logs stay clean.
      terms.forEach((t, i) => {
        if (new RegExp(`(?<![A-Za-z0-9])${escape(t)}(?![A-Za-z0-9])`, 'i').test(text)) problems.push(`${f} contains private term ${i + 1}`);
      });
    }
    return { problems, note: `${terms.length} terms, ${scanned.length} files of source and build` };
  };

  return checks;
}
