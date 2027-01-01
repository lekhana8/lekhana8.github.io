// Checks that build the site again with other settings, one build at a time.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';
import { promisify } from 'node:util';
import { AxeBuilder } from '@axe-core/playwright';
import { launch } from '../lib/browser.mjs';
import { readYaml, walk } from '../lib/files.mjs';
import { serve } from '../lib/server.mjs';
import { postRoute } from '../lib/site.mjs';

export function buildChecks({ real, drafts }) {
  const checks = {};

  // Builds the site once for each address and looks for the other one.
  checks['address'] = async () => {
    const addresses = ['https://lekhanaundela.com', 'https://lekhana8.github.io'];
    // Dates must read the same wherever the site is built.
    const zones = { [addresses[0]]: 'Pacific/Kiritimati', [addresses[1]]: 'Pacific/Pago_Pago' };
    const { docs, pages, posts } = drafts;
    const problems = [];
    let scanned = 0;
    for (const address of addresses) {
      const out = `dist-address/${new URL(address).host}`;
      await promisify(execFile)('npx', ['astro', 'build', '--force', '--outDir', out], { env: { ...process.env, SITE_URL: address, SHOW_DRAFTS: 'true', TZ: zones[address] } });
      const other = new URL(addresses.find((a) => a !== address)).host;
      const built = (await walk(out)).filter((f) => /\.(html|xml|txt)$/.test(f));
      for (const f of built) if ((await readFile(f, 'utf8')).includes(other)) problems.push(`${address}: ${relative(out, f)} contains ${other}`);
      scanned += built.length;
      const read = (f) => readFile(join(out, f), 'utf8').catch(() => '');
      if (!(await read('robots.txt')).includes(`Sitemap: ${address}/sitemap-index.xml`)) problems.push(`${address}: robots.txt does not name the sitemap`);
      if (!(await read('sitemap-index.xml')).includes(`<loc>${address}/sitemap-0.xml</loc>`)) problems.push(`${address}: the sitemap index is wrong`);
      const sitemap = await read('sitemap-0.xml');
      if (sitemap.includes('404')) problems.push(`${address}: the sitemap lists the 404 page`);
      const feed = await read('rss.xml');
      for (const [, link] of feed.matchAll(/<(?:link|guid)[^>]*>([^<]*)</g)) if (!link.startsWith(`${address}/`)) problems.push(`${address}: the feed links to ${link}`);
      for (const route of pages) {
        const post = posts.find((p) => postRoute(p.slug) === route);
        const elsewhere = Boolean(post?.data.canonical);
        if (sitemap.includes(`<loc>${address}${route}</loc>`) === elsewhere) problems.push(`${address}: the sitemap ${elsewhere ? 'lists' : 'does not list'} ${route}`);
        const html = await read(join(route, 'index.html'));
        if (html.match(/<time[^>]*>[^<]*/g)?.join() !== docs.get(route).toString().match(/<time[^>]*>[^<]*/g)?.join()) problems.push(`${address}: ${route} shows other dates when built in ${zones[address]}`);
        if (post && !html.includes(`"image":"${address}/og/${post.slug}.png"`)) problems.push(`${address}: the JSON-LD of ${route} uses another address`);
        for (const tag of [...(elsewhere ? [] : [`rel="canonical" href="${address}${route}"`, `property="og:url" content="${address}${route}"`]), `property="og:image" content="${address}/og/`, `name="twitter:image" content="${address}/og/`])
          if (!html.includes(tag)) problems.push(`${address}: ${route} lacks ${tag}`);
      }
    }
    await rm('dist-address', { recursive: true, force: true });
    // The address may be written only in the config, the release workflow, and here to test it.
    for (const f of await walk('.', ['dist', 'dist-drafts', 'dist-preview'])) {
      if (/\.(png|webp|jpg)$/.test(f) || ['astro.config.mjs', 'scripts/checks/builds.mjs', '.github/workflows/deploy.yml'].includes(f)) continue;
      const text = await readFile(f, 'utf8');
      if (addresses.some((a) => text.includes(new URL(a).host))) problems.push(`${f} writes the site address`);
    }
    return { problems, note: `${addresses.length} addresses, ${scanned} built files` };
  };

  // Rebuilds the site with every optional fact, then with none, in a scratch copy.
  checks['optional-facts'] = async () => {
    const problems = [];
    const optional = ['email', 'linkedin', 'github', 'medium', 'title', 'detail', 'college', 'degree', 'grade'];
    const sample = { email: 'someone@site.invalid.com' };
    const optionalIn = { 'about.yaml': ['story', 'short'], 'work.yaml': ['story'], 'writing.yaml': ['intro'] };
    const contentFiles = [...Object.keys(optionalIn), 'profile.yaml', ...(await readdir('src/content/experience')).map((f) => `experience/${f}`)];
    const browser = await launch();
    for (const variant of ['all', 'none']) {
      const root = join('.variants', variant);
      await rm(root, { recursive: true, force: true });
      await mkdir(root, { recursive: true });
      for (const f of ['src', 'public', 'integrations', 'scripts', 'package.json', 'astro.config.mjs', 'tsconfig.json']) if (existsSync(f)) await cp(f, join(root, f), { recursive: true });
      await symlink('../../node_modules', join(root, 'node_modules'));
      for (const f of contentFiles) {
        const path = join(root, 'src/content', f);
        const data = await readYaml(path);
        if (variant === 'none') {
          for (const k of optionalIn[f] ?? optional) delete data[k];
          if (data.contact) data.contact = { title: data.contact.title };
        }
        else if (f === 'profile.yaml') for (const k in sample) data[k] ??= sample[k];
        else for (const k of optionalIn[f] ?? []) data[k] ??= k === 'intro' ? 'A test.' : { title: 'Test', text: 'A test.', ...(f === 'about.yaml' && k === 'story' && { text: undefined, paragraphs: ['A test.'] }) };
        await writeFile(path, JSON.stringify(data)); // JSON is valid YAML
      }
      // No post at all, and every project with a picture or none.
      await rm(join(root, 'src/content/posts'), { recursive: true, force: true });
      if (variant === 'all')
        for (const f of (await walk(join(root, 'src/content/projects'))).filter((f) => f.endsWith('.md'))) {
          await writeFile(f.replace(/md$/, 'svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500"><rect width="800" height="500" fill="#777"/></svg>');
          await writeFile(f, (await readFile(f, 'utf8')).replace(/^picture(Alt)?:.*\n/gm, '').replace('---\n', `---\npicture: ./${basename(f).replace(/md$/, 'svg')}\npictureAlt: A test picture\n`));
        }
      await promisify(execFile)('npx', ['astro', 'build', '--force', '--root', root], { env: { ...process.env, SHOW_DRAFTS: '' } });
      const site = await serve(join(root, 'dist'));
      for (const route of real.pages.filter((r) => !r.startsWith('/writing/'))) {
        const say = (p) => problems.push(`${variant} facts, ${route}: ${p}`);
        const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
        await page.goto(site.url + route);
        const seen = await page.evaluate(() => ({
          text: document.body.innerText,
          hrefs: [...document.querySelectorAll('a')].map((a) => a.getAttribute('href')),
          dead: [...document.querySelectorAll('a[href^="#"]')].filter((a) => !document.getElementById(a.hash.slice(1))).map((a) => a.hash),
          empty: [...document.querySelectorAll('main a, main li, main p:not([role=status]), main h1, main h2, main h3, main ul, main ol, main dd, main section')].filter((e) => !e.textContent.trim() && !e.querySelector('img, svg')).map((e) => e.tagName),
          wide: document.documentElement.scrollWidth,
        }));
        if (/undefined|null|\{places\}/.test(seen.text)) say('shows a missing value');
        if (seen.dead.length) say(`links to hidden sections: ${seen.dead}`);
        if (seen.empty.length) say(`has empty elements: ${seen.empty}`);
        if (seen.wide > 360) say(`is ${seen.wide}px wide at 360px`);
        const outside = seen.hrefs.filter((h) => /^(https|mailto):/.test(h));
        if (variant === 'none' && (outside.length || seen.hrefs.some((h) => /#(contact|writing)$|^\/writing\//.test(h)))) say('still links to contact or writing');
        if (variant === 'all' && !(outside.some((h) => h.startsWith('mailto:')) && seen.hrefs.includes('#contact'))) say('does not show the contact links');
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        violations.forEach((v) => say(`axe ${v.id}`));
        await page.context().close();
      }
      site.close();
    }
    await browser.close();
    await rm('.variants', { recursive: true, force: true });
    return { problems, note: 'every optional fact, then none' };
  };

  return checks;
}
