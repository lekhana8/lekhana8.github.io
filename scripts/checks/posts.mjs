// Checks on the posts. They work out the right answer from the Markdown files,
// not with the site's own code, and compare it with what was built.
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { parse } from 'node-html-parser';
import { readYaml } from '../lib/files.mjs';
import { codeBlocks, plain, postRoute } from '../lib/site.mjs';

const decode = (text) => parse(`<p>${text}</p>`).text;

export function postChecks({ real, drafts, builds, open, reports }) {
  const checks = {};
  const postPages = builds.flatMap((build) => build.posts.map((post) => ({ build, post, route: postRoute(post.slug), where: `${build.label}${postRoute(post.slug)}` })));

  // Looks for every trace of a draft in the site that will be published.
  checks['drafts'] = async () => {
    const problems = [];
    const hidden = drafts.posts.filter((p) => p.draft);
    const textOf = async (b) => (await Promise.all(b.files.filter((f) => /\.(html|xml|txt|js|css|json)$/.test(f)).map(async (f) => plain(decode(await readFile(f, 'utf8')) + (await readFile(f, 'utf8')))))).join('\n');
    const [inReal, inDrafts] = [await textOf(real), await textOf(drafts)];
    for (const { slug, dir, data, body } of hidden) {
      const firstWords = plain(body.trim().split('\n')[0]).slice(0, 60);
      // A picture keeps its name, followed by a fingerprint of what is in it.
      const pictures = (await readdir(dir)).filter((f) => f !== 'index.md').map((f) => f.replace(/\.\w+$/, '.'));
      const fingerprints = (b) => b.files.map((f) => f.split('/').pop()).filter((f) => pictures.some((p) => f.startsWith(p)));
      const shared = fingerprints(drafts).filter((f) => real.posts.length === 0 || !inReal.includes(f));
      const traces = (b, text) => ({
        address: text.includes(`/writing/${slug}/`) || b.pages.includes(postRoute(slug)),
        title: text.includes(plain(data.title)),
        'sharing image': existsSync(join(b.dist, 'og', `${slug}.png`)),
      });
      for (const [what, found] of Object.entries(traces(real, inReal))) if (found) problems.push(`the real site shows the ${what} of the draft ${slug}`);
      for (const [what, found] of Object.entries(traces(drafts, inDrafts))) if (!found) problems.push(`the build with drafts lacks the ${what} of ${slug}`);
      if (inReal.includes(firstWords)) problems.push(`the real site shows the text of the draft ${slug}`);
      const leaked = shared.filter((f) => real.files.some((r) => r.endsWith(`/${f}`)));
      if (leaked.length) problems.push(`the real site holds a picture of the draft ${slug}: ${leaked[0]}`);
      if (pictures.length && !shared.length) problems.push(`the build with drafts lacks the pictures of ${slug}`);
      for (const f of ['rss.xml', 'sitemap-0.xml'])
        if (!(await readFile(join(drafts.dist, f), 'utf8')).includes(postRoute(slug)) && !data.canonical) problems.push(`the build with drafts lacks ${slug} in ${f}`);
      if (!drafts.docs.get(postRoute(slug))?.querySelector('h1 ~ .post-meta .draft-label')) problems.push(`${slug} is a draft without the Draft label`);
    }
    if (!real.posts.length && real.pages.some((r) => r.startsWith('/writing'))) problems.push('the real site has a writing page but no post');
    return { problems, note: `${hidden.length} drafts, ${real.posts.length} published` };
  };

  checks['posts'] = async () => {
    const problems = [];
    const months = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
    const latestToday = new Date(Date.now() + 14 * 3600e3).toISOString().slice(0, 10); // it is already tomorrow somewhere
    for (const { docs, posts, label } of builds) {
      const slugs = posts.map((p) => p.slug);
      const listed = (route) => docs.get(route)?.querySelectorAll('.post-entry').map((e) => e.getAttribute('data-post')) ?? [];
      const same = (a, b) => a.join() === b.join();
      if (!same(listed('/writing/'), slugs)) problems.push(`${label}/writing/ lists ${listed('/writing/')}, not ${slugs}`);
      if (!same(listed('/'), slugs.slice(0, 3))) problems.push(`${label}/ lists ${listed('/')}, not ${slugs.slice(0, 3)}`);
      for (const [i, post] of posts.entries()) {
        const say = (text) => problems.push(`${label}${postRoute(post.slug)} ${text}`);
        const doc = docs.get(postRoute(post.slug));
        if (!doc) { say('was not built'); continue; }
        if (!post.draft && String(post.data.date) > latestToday) say(`has a date in the future: ${post.data.date}`);

        const typed = doc.querySelectorAll('h1, .post-summary, .post-body, .post-entry').map((e) => { const c = e.clone(); c.querySelectorAll('pre, code').forEach((x) => x.remove()); return c.text; }).join(' ');
        if (/['"]/.test(typed)) say(`shows a straight quote or apostrophe: "${typed.match(/.{0,20}['"].{0,20}/)[0]}"`);

        const words = doc.querySelector('.post-body').clone();
        words.querySelectorAll('pre').forEach((e) => e.remove());
        const minutes = Math.max(1, Math.ceil(words.structuredText.split(/\s+/).filter((w) => w).length / 200));
        const day = months.format(new Date(`${post.data.date}T00:00:00Z`));
        const changed = post.data.updated && months.format(new Date(`${post.data.updated}T00:00:00Z`));
        const meta = doc.querySelector('.post-header .post-meta');
        const times = meta.querySelectorAll('time').map((t) => `${t.getAttribute('datetime')}=${t.text}`);
        const wanted = [`${post.data.date}=${day}`, ...(changed ? [`${post.data.updated}=${changed}`] : [])];
        if (!same(times, wanted)) say(`shows the dates ${times}, not ${wanted}`);
        if (!plain(meta.text).includes(`${minutes} min read`)) say(`shows "${meta.querySelector('.reading-time')?.text}", not ${minutes} min read`);
        for (const route of ['/', '/writing/']) {
          const entry = docs.get(route).querySelector(`[data-post="${post.slug}"]`);
          if (!entry) continue;
          const text = post.data.promise ?? post.data.summary;
          for (const part of [post.data.title, text, day, `${minutes}\u00a0min\u00a0read`]) if (!plain(entry.text).includes(plain(part))) say(`is listed on ${route} without "${part}"`);
        }

        const next = doc.querySelectorAll('.next-post .post-entry').map((e) => e.getAttribute('data-post'));
        const chosen = post.data.next !== post.slug && slugs.includes(post.data.next) ? post.data.next : slugs[i + 1] ?? slugs[0];
        if (!same(next, posts.length > 1 ? [chosen] : [])) say(`suggests ${next}, not ${chosen}`);
        const first = doc.querySelector('.first-published a')?.getAttribute('href');
        if (first !== post.data.firstPublished) say(`links to ${first} as first published, not ${post.data.firstPublished}`);
      }
    }
    return { problems, note: `${drafts.posts.length} posts` };
  };

  checks['feed'] = async () => {
    const problems = [];
    const page = await open(drafts, '/404.html', 800, 600);
    for (const { dist, label, posts, docs } of builds) {
      const say = (text) => problems.push(`${label}/rss.xml ${text}`);
      const feed = await page.evaluate((xml) => {
        const doc = new DOMParser().parseFromString(xml, 'application/xml');
        const error = doc.querySelector('parsererror')?.textContent;
        const text = (e, name) => e.querySelector(`:scope > ${name}`)?.textContent;
        return { error, title: text(doc.querySelector('channel'), 'title'), link: text(doc.querySelector('channel'), 'link'), items: [...doc.querySelectorAll('item')].map((e) => ({ title: text(e, 'title'), summary: text(e, 'description'), date: text(e, 'pubDate'), link: text(e, 'link') })) };
      }, await readFile(join(dist, 'rss.xml'), 'utf8'));
      if (feed.error) { say(`is not valid XML: ${feed.error.slice(0, 120)}`); continue; }
      if (!feed.title || !feed.link?.startsWith('https://')) say('has no title or link');
      const listed = docs.get('/writing/')?.querySelectorAll('.post-entry').map((e) => postRoute(e.getAttribute('data-post'))) ?? [];
      const links = feed.items.map((i) => new URL(i.link));
      if (links.map((l) => l.pathname).join() !== listed.join()) say('does not hold the same posts as the writing page');
      for (const [i, item] of feed.items.entries()) {
        const { data } = posts[i] ?? {};
        if (links[i].origin !== new URL(feed.link).origin) say(`links to another site: ${item.link}`);
        if (!docs.has(links[i].pathname)) say(`links to a page that does not exist: ${item.link}`);
        if (plain(item.title) !== plain(data?.title) || plain(item.summary) !== plain(data?.summary)) say(`has the wrong title or summary for ${item.link}`);
        if (new Date(item.date).toISOString().slice(0, 10) !== String(data?.date)) say(`has the wrong date for ${item.link}`);
      }
    }
    await page.context().close();
    return { problems, note: `${builds.map((b) => b.posts.length).join(' + ')} posts` };
  };

  checks['text-width'] = async () => {
    const problems = [];
    const averages = [];
    for (const { build, route, where } of postPages) {
      const page = await open(build, route, 1440, 900);
      await page.evaluate(() => document.fonts.ready); // the real letters, also on a slow machine
      const { size, lines } = await page.evaluate(() => {
        const lines = [];
        for (const p of document.querySelectorAll('.post-body > p')) {
          if (p.querySelector('img, code')) continue; // code has wider letters
          const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          const own = [];
          let bottom = -Infinity;
          for (let n; (n = walker.nextNode()); )
            for (let i = 0; i < n.length; i++) {
              range.setStart(n, i);
              range.setEnd(n, i + 1);
              const box = range.getBoundingClientRect();
              if (!box.width) continue;
              if (box.top >= bottom - 2) { own.push(''); bottom = box.bottom; }
              own[own.length - 1] += n.data[i];
            }
          lines.push(...own.slice(0, -1).map((l) => l.trim().length)); // the last line is rarely full
        }
        return { size: parseFloat(getComputedStyle(document.querySelector('.post-body p')).fontSize), lines };
      });
      if (size < 17 || size > 19) problems.push(`${where} has body text of ${size}px, not 17 to 19`);
      if (lines.length >= 5) {
        const average = lines.reduce((a, b) => a + b) / lines.length;
        averages.push(average.toFixed(1));
        if (average < 60 || average > 70) problems.push(`${where} has ${average.toFixed(1)} characters on a full line, not 60 to 70`);
      }
      await page.context().close();
    }
    return { problems, note: averages.length ? `average ${averages.join(', ')} characters, on posts with at least 5 full lines` : 'no long post' };
  };

  const refuseClipboard = () => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); };
  const refuseOlderCopy = () => { document.execCommand = () => false; };
  checks['code'] = async () => {
    const problems = [];
    const { copied, copyCodeFailed } = await readYaml('src/content/labels.yaml');
    let count = 0;
    for (const { build, post, route, where } of postPages) {
      const blocks = codeBlocks(post.body);
      const page = await open(build, route, 360, 740, { permissions: ['clipboard-read', 'clipboard-write'] });
      const shown = page.locator('.post-body pre');
      if ((await shown.count()) !== blocks.length) problems.push(`${where} shows ${await shown.count()} code blocks, the file has ${blocks.length}`);
      for (const [i, code] of blocks.entries()) {
        count++;
        const pre = shown.nth(i);
        const button = page.locator('.post-body .code .copy-button').nth(i);
        await button.click();
        const message = page.locator('.post-body .copy-message').nth(i);
        await message.filter({ hasText: copied }).waitFor({ timeout: 2000 }).catch(() => problems.push(`${where} block ${i + 1} does not say "${copied}"`));
        if ((await message.getAttribute('role')) !== 'status') problems.push(`${where} block ${i + 1} does not tell a screen reader`);
        const clipboard = await page.evaluate(() => navigator.clipboard.readText());
        if (clipboard !== code) problems.push(`${where} block ${i + 1} copies something else than the file holds`);
        const box = await pre.evaluate((e) => ({ wide: e.scrollWidth > e.clientWidth + 1, right: e.getBoundingClientRect().right }));
        if (box.right > 360) problems.push(`${where} block ${i + 1} reaches past the edge of the screen`);
        if (box.wide) {
          await pre.focus();
          await page.keyboard.press('ArrowRight');
          const moved = await page.waitForFunction((e) => e.scrollLeft > 0, await pre.elementHandle(), { timeout: 2000 }).catch(() => null);
          if (!moved) problems.push(`${where} block ${i + 1} cannot be scrolled with the keyboard`);
        }
      }
      if (blocks.length) {
        // When the browser refuses the usual way, the older way copies. When it refuses both, the page says so.
        await page.evaluate(() => navigator.clipboard.writeText('something else'));
        await page.evaluate(refuseClipboard);
        await page.locator('.post-body .code .copy-button').first().click();
        await page.waitForTimeout(100);
        if ((await page.evaluate(() => navigator.clipboard.readText())) !== blocks[0]) problems.push(`${where} does not copy the older way`);
        await page.evaluate(refuseOlderCopy);
        await page.locator('.post-body .code .copy-button').first().click();
        await page.locator('.post-body .copy-message').first().filter({ hasText: copyCodeFailed }).waitFor({ timeout: 2000 }).catch(() => problems.push(`${where} says nothing when copying fails`));
      }
      await page.context().close();
    }

    // The email button, in the same way.
    const { email } = await readYaml('src/content/profile.yaml');
    const page = await open(real, '/', 360, 740, { permissions: ['clipboard-read', 'clipboard-write'] });
    const button = page.locator('.contact .envelope');
    await button.click();
    await page.locator('.contact [role=status]', { hasText: copied }).waitFor({ timeout: 2000 }).catch(() => problems.push('the email button does not say it copied'));
    if ((await page.evaluate(() => navigator.clipboard.readText())) !== email) problems.push('the email button copies something else');
    await page.evaluate(() => navigator.clipboard.writeText('something else'));
    await page.evaluate(refuseClipboard);
    await button.click();
    await page.waitForTimeout(100);
    if ((await page.evaluate(() => navigator.clipboard.readText())) !== email) problems.push('the email button does not copy the older way');
    await page.evaluate(refuseOlderCopy);
    await button.click();
    await page.locator('.contact [role=status]', { hasText: email }).waitFor({ timeout: 2000 }).catch(() => problems.push('the email button does not show the address when copying fails'));
    await page.context().close();

    return { problems, note: `${count} blocks` };
  };

  checks['tables'] = async () => {
    const problems = [];
    let count = 0;
    for (const { build, post, route, where } of postPages) {
      const page = await open(build, route, 360, 740);
      const tables = page.locator('.post-body table');
      // What was typed between backticks in the rows of each table.
      const rows = post.body.replace(/^(`{3,})[\s\S]*?^\1/gm, '').split('\n').filter((l) => /^\s*\|/.test(l));
      const typed = rows.flatMap((l) => [...l.matchAll(/(`+)(.+?)\1/g)].map((m) => m[2].trim().replaceAll('\\|', '|')));
      const shown = await page.locator('.post-body td code, .post-body th code').allTextContents();
      if (typed.join('\n') !== shown.join('\n')) problems.push(`${where} shows other code in a table than was typed: ${shown.filter((s, i) => s !== typed[i])}`);
      for (let i = 0; i < (await tables.count()); i++) {
        count++;
        const found = await tables.nth(i).evaluate((table) => {
          const area = table.parentElement;
          const lost = [...table.querySelectorAll('th, td')].filter((cell) => {
            area.scrollLeft = cell.offsetLeft;
            const [c, a] = [cell.getBoundingClientRect(), area.getBoundingClientRect()];
            return c.left < a.left - 1 || (c.right > a.right + 1 && c.width <= a.width) || a.right > innerWidth;
          }).map((cell) => cell.textContent);
          area.scrollLeft = 0;
          return {
            lost,
            broken: [...table.querySelectorAll('code')].filter((c) => c.getClientRects().length > 1).map((c) => c.textContent),
            heads: table.querySelectorAll('thead th').length,
            wide: area.scrollWidth > area.clientWidth + 1,
            reachable: area.tabIndex === 0,
          };
        });
        if (found.lost.length) problems.push(`${where} table ${i + 1} has cells that cannot be reached: ${found.lost}`);
        if (found.broken.length) problems.push(`${where} table ${i + 1} breaks code across lines: ${found.broken}`);
        if (!found.heads) problems.push(`${where} table ${i + 1} has no header cells`);
        if (found.wide && !found.reachable) problems.push(`${where} table ${i + 1} cannot be scrolled with the keyboard`);
      }
      await page.context().close();
    }
    return { problems, note: `${count} tables at 360px` };
  };

  checks['covers'] = async () => {
    const problems = [];
    let largest = 0;
    let drawing = 0;
    for (const { build, route, where } of postPages) {
      const page = await open(build, route, 390, 844, { deviceScaleFactor: 3 });
      const sources = await page.locator('[data-post-cover] img').evaluateAll((els) => els.map((e) => e.currentSrc).filter(Boolean));
      for (const src of sources) {
        const bytes = (await readFile(join(build.dist, new URL(src).pathname))).length;
        largest = Math.max(largest, bytes);
        if (bytes > 60 * 1024) problems.push(`${where} sends a cover of ${Math.round(bytes / 1024)} KB to a phone, limit 60 KB`);
      }
      // A drawing that follows the colors comes with the page itself.
      for (const svg of await page.locator('svg.drawing').evaluateAll((els) => els.map((e) => e.outerHTML))) {
        const bytes = gzipSync(svg).length;
        drawing = Math.max(drawing, bytes);
        if (bytes > 8 * 1024) problems.push(`${where} holds a drawing of ${(bytes / 1024).toFixed(1)} KB compressed, limit 8 KB`);
      }
      await page.context().close();
    }
    for (const b of builds)
      for (const f of b.files.filter((f) => f.endsWith('.html'))) {
        const bytes = gzipSync(await readFile(f)).length;
        if (bytes > 80 * 1024) problems.push(`${f} is ${Math.round(bytes / 1024)} KB compressed, limit 80 KB`);
      }
    return { problems, note: `largest cover file ${(largest / 1024).toFixed(1)} KB, largest drawing ${(drawing / 1024).toFixed(1)} KB` };
  };

  checks['transition'] = async () => {
    const problems = [];
    const [first, second] = [drafts.posts.find((p) => p.data.cover), drafts.posts.filter((p) => p.data.cover)[1]];
    if (!second) return { skipped: true, note: 'needs two posts with covers' };
    /** Writes down what was carried into each page that opens. */
    const watch = () => {
      const named = () => [...document.querySelectorAll('*')].filter((e) => e.style?.viewTransitionName).map((e) => e.style.viewTransitionName);
      addEventListener('pagereveal', async (event) => {
        const log = { carried: false, parts: [], names: [], left: null, longest: 0 };
        window.__change = log;
        if (!event.viewTransition) { log.done = true; return; }
        await event.viewTransition.ready.catch((e) => (log.error = String(e)));
        log.carried = !log.error;
        const all = document.getAnimations().filter((a) => a.effect.pseudoElement?.startsWith('::view-transition')); // not the page's own movement
        // A part is carried when it is in both pages, which gives it an old and a new picture.
        const of = (kind) => all.map((a) => a.effect.pseudoElement).filter((p) => p?.startsWith(`::view-transition-${kind}(post-`)).map((p) => p.match(/post-(\w+)/)[1]);
        log.parts = [...new Set(of('old').filter((p) => of('new').includes(p)))].sort();
        log.names = named();
        log.longest = Math.max(0, ...all.map((a) => a.effect.getComputedTiming().endTime));
        await event.viewTransition.finished;
        log.left = named();
        log.done = true;
      });
    };
    const start = async (route, options = {}) => {
      const page = await open(drafts, route, 1280, 900, options);
      if (options.javaScriptEnabled !== false) await page.addInitScript(watch);
      return page;
    };
    const go = async (page, step, path) => {
      await step();
      await page.waitForURL((url) => url.pathname === path, { timeout: 5000 });
      await page.waitForFunction(() => window.__change?.done, null, { timeout: 5000 });
      return page.evaluate(() => window.__change);
    };
    const expect = (what, log, parts = 'cover,title') => {
      if (log.parts.join() !== parts) problems.push(`${what}: carried "${log.parts}", not "${parts}"${log.error ? ` (${log.error})` : ''}`);
      if (new Set(log.names).size !== log.names.length) problems.push(`${what}: two elements share a name`);
      if (log.left?.length) problems.push(`${what}: names were not cleared: ${log.left}`);
      if (log.longest > 400) problems.push(`${what}: takes ${log.longest}ms, limit 400`);
    };
    let longest = 0;
    for (const [list, post] of [['/', second], ['/writing/', second]]) {
      const page = await start(list);
      const link = () => page.locator(`main [data-post="${post.slug}"] a`).click();
      const into = await go(page, link, postRoute(post.slug));
      expect(`${list} to the post`, into);
      longest = Math.max(longest, into.longest);
      // A page kept in memory keeps its old notes, so clear them first.
      expect(`back to ${list}`, await go(page, () => page.goBack(), list));
      expect(`forward from ${list}`, await go(page, () => page.goForward(), postRoute(post.slug)));
      await page.context().close();
    }
    {
      const page = await start(postRoute(first.slug));
      const target = drafts.docs.get(postRoute(first.slug)).querySelector('.next-post .post-entry').getAttribute('data-post');
      const parts = drafts.posts.find((p) => p.slug === target).data.cover ? 'cover,title' : 'title';
      const step = () => page.locator('.next-post a').click();
      expect('the suggested post', await go(page, step, postRoute(target)), parts);
      expect('back from the suggested post', await go(page, () => page.goBack(), postRoute(first.slug)), parts);
      await page.context().close();
    }
    {
      const page = await start('/writing/', { reducedMotion: 'reduce' });
      const log = await go(page, () => page.locator(`[data-post="${second.slug}"] a`).click(), postRoute(second.slug));
      if (log.carried) problems.push('with reduced motion the page still changes with an animation');
      await page.context().close();
    }
    {
      const page = await start('/writing/', { javaScriptEnabled: false });
      await page.locator(`[data-post="${second.slug}"] a`).click();
      await page.waitForURL((url) => url.pathname === postRoute(second.slug), { timeout: 5000 }).catch(() => problems.push('without JavaScript the link does not open the post'));
      await page.context().close();
    }
    return { problems, note: `Chromium, ${Math.round(longest)}ms` };
  };

  // For a person to read. It never fails.
  checks['facts'] = async () => {
    const jobs = await Promise.all((await readdir('src/content/experience')).map((f) => readYaml(join('src/content/experience', f))));
    const companies = [...new Set([...jobs.flatMap((j) => j.company ?? []), 'Cox', 'Microsoft', 'Google', 'Amazon', 'OpenAI', 'Anthropic', 'Apple', 'Meta', 'GitHub', 'LinkedIn', 'Medium', 'Azure', 'Docker'])];
    const claim = new RegExp(`\\d|%|\\b(percent|half|twice|double|dozens?|hundreds?|thousands?|millions?|two|three|four|five|six|seven|eight|nine|ten)\\b|\\b(${companies.join('|')})\\b`, 'i');
    const out = ['# Facts to confirm', '', 'Every sentence in a published post that holds a number or a company name.', ''];
    let count = 0;
    for (const post of real.posts) {
      const body = real.docs.get(postRoute(post.slug)).querySelector('.post-body').clone();
      body.querySelectorAll('pre').forEach((e) => e.remove());
      const sentences = [post.data.summary, post.data.promise ?? '', ...body.structuredText.split('\n')].flatMap((l) => l.split(/(?<=[.!?][”"]?)\s+/)).map((s) => s.trim()).filter((s) => claim.test(s));
      count += sentences.length;
      out.push(`## ${post.data.title}`, '', ...(sentences.length ? sentences.map((s) => `- [ ] ${s}`) : ['Nothing to confirm.']), '');
    }
    if (!real.posts.length) out.push('No post is published.');
    await writeFile(join(reports, 'facts.md'), out.join('\n') + '\n');
    return { note: `${count} sentences in ${join(reports, 'facts.md')}` };
  };

  return checks;
}
