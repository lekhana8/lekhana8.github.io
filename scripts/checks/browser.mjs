// Checks that open every page in a browser.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { AxeBuilder } from '@axe-core/playwright';
import { rolldown } from 'rolldown';
import { readYaml } from '../lib/files.mjs';
import { pageName } from '../lib/site.mjs';

export function browserChecks({ builds, everyPage, open, settled, showLazyPictures, reports }) {
  const checks = {};

  checks['first-screen'] = async () => {
    const problems = [];
    const { hello } = await readYaml('src/content/profile.yaml');
    for (const build of builds)
      for (const [width, height] of [[360, 740], [1440, 900]]) {
        const page = await open(build, '/', width, height);
        const inView = async (what, locator) => {
          const boxes = await locator.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.top, r.bottom, r.height]));
          if (!boxes.some(([top, bottom, h]) => h > 0 && top >= 0 && bottom <= height)) problems.push(`${build.label}/ ${width}x${height}: ${what} is not in the first screen`);
        };
        await inView('who Lekhana is', page.locator('h1', { hasText: hello.name }));
        await inView('what they do', page.locator('main p', { hasText: hello.paragraphs[0] }));
        await inView('a way to act', page.locator('main .actions a'));
        await page.screenshot({ path: join(reports, `${build.name === 'drafts' ? 'drafts-' : ''}first-screen-${width}.png`) });
        await page.context().close();
      }
    return { problems };
  };

  checks['responsive'] = async () => {
    const problems = [];
    for (const { build, route, where } of everyPage)
      for (const width of [320, 360, 768, 1440]) {
        const page = await open(build, route, width, 900);
        const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
        if (scroll > width) problems.push(`${where} at ${width}px is ${scroll}px wide`);
        await showLazyPictures(page);
        await page.screenshot({ path: join(reports, `${build.name === 'drafts' ? 'drafts-' : ''}${pageName(route)}-${width}.png`), fullPage: true });
        await page.context().close();
      }
    return { problems };
  };

  checks['axe'] = async () => {
    const problems = [];
    for (const { build, route, where } of [...everyPage, ...builds.map((build) => ({ build, route: '/404.html', where: `${build.label}/404.html` }))])
      for (const width of [360, 1440]) {
        const page = await open(build, route, width, 900);
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        for (const v of violations) problems.push(`${where} at ${width}px: ${v.id}, ${v.nodes.length}x, ${v.nodes[0].target}`);
        await page.context().close();
      }
    return { problems, note: 'WCAG 2.2 AA tags' };
  };

  checks['keyboard'] = async () => {
    const problems = [];
    let count = 0;
    for (const { build, route, where } of everyPage) {
      const page = await open(build, route, 1440, 900);
      const expected = await page.evaluate(() => {
        // Tab reaches the chosen tab of a tab list, and the arrow keys the others.
        const all = [...document.querySelectorAll('a[href], button:not([role=tab][tabindex="-1"]), input, select, textarea, summary, [tabindex="0"]')];
        all.forEach((e, i) => (e.dataset.k = i));
        return all.map((e) => e.textContent.trim().slice(0, 40));
      });
      const reached = new Set();
      for (let i = 0; i < expected.length + 2; i++) {
        await page.keyboard.press('Tab');
        const now = await page.evaluate(async () => {
          const e = document.activeElement;
          if (!e?.dataset.k) return null;
          // A box taller than half the window counts when any of it shows.
          const onScreen = () => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && (r.height > innerHeight / 2 ? r.top < innerHeight && r.bottom > 0 : r.top >= -1 && r.bottom <= innerHeight + 1);
          };
          // The browser scrolls just after the focus moves, so give it up to a second.
          for (const end = performance.now() + 1000; !onScreen() && performance.now() < end; ) await new Promise((r) => setTimeout(r, 50));
          // A card shows its focus around the whole card, on a layer over it.
          const ringOn = (s) => (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none';
          return {
            k: e.dataset.k,
            ring: ringOn(getComputedStyle(e)) || ringOn(getComputedStyle(e, '::after')),
            onScreen: onScreen(),
          };
        });
        if (!now || reached.has(now.k)) continue;
        reached.add(now.k);
        if (!now.ring) problems.push(`${where} no visible focus on "${expected[now.k]}"`);
        if (!now.onScreen) problems.push(`${where} focused but off screen: "${expected[now.k]}"`);
      }
      for (const list of await page.locator('[role=tablist]').all()) {
        const tabs = list.locator('[role=tab]');
        await tabs.first().focus();
        for (let i = 1; i < (await tabs.count()); i++) {
          await page.keyboard.press('ArrowRight');
          const ok = await tabs.nth(i).evaluate((t) => t === document.activeElement && t.ariaSelected === 'true' && document.getElementById(t.getAttribute('aria-controls')).checkVisibility());
          if (!ok) problems.push(`${where} the arrow keys do not open "${await tabs.nth(i).textContent()}"`);
        }
      }
      expected.forEach((t, k) => reached.has(String(k)) || problems.push(`${where} cannot reach "${t}" with Tab`));
      count += expected.length;
      await page.context().close();
    }
    return { problems, note: `${count} controls` };
  };

  checks['reduced-motion'] = async () => {
    const problems = [];
    for (const { build, route, where } of everyPage) {
      const page = await open(build, route, 1440, 900, { reducedMotion: 'reduce' });
      const moving = await page.evaluate(() =>
        [...document.querySelectorAll('*')].filter((e) => {
          const s = getComputedStyle(e);
          const long = (v) => v.split(',').some((d) => parseFloat(d) > 0.01);
          return (s.animationName !== 'none' && long(s.animationDuration)) || long(s.transitionDuration) || s.scrollBehavior === 'smooth';
        }).map((e) => e.tagName.toLowerCase() + (e.className ? `.${e.className}` : '')).slice(0, 5));
      const running = await page.evaluate(() => document.getAnimations().length);
      if (moving.length || running) problems.push(`${where} still moves: ${moving.join(', ')} (${running} running)`);
      await page.context().close();
    }
    return { problems };
  };

  checks['scrolling'] = async () => {
    const problems = [];
    for (const { build, route, where } of everyPage) {
      const page = await open(build, route, 1440, 300);
      const top = () => page.evaluate(() => scrollY);
      const press = async (key) => {
        const before = await top();
        // Chromium ignores a key pressed after the page has stopped but before it reports
        // "scrollend", so wait for that report and not only for the page to look still.
        // Listen while the event is on its way down: on a busy machine, Lenis stops it there.
        await page.evaluate(() => { window.ended = new Promise((done) => addEventListener('scrollend', () => done(true), { once: true, capture: true })); });
        await page.keyboard.press(key);
        const ended = await page.evaluate(() => Promise.race([window.ended, new Promise((done) => setTimeout(done, 10000))]));
        if (!ended) problems.push(`${where} ${key} does not finish a scroll within 10 seconds`);
        await settled(page);
        return (await top()) - before;
      };
      const atBottom = () => page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2);
      for (const key of ['ArrowDown', 'PageDown', 'Space', 'End']) if (!(await atBottom()) && (await press(key)) <= 0) problems.push(`${where} ${key} does not scroll down`);
      if (await page.evaluate(() => scrollY + innerHeight < document.documentElement.scrollHeight - 2)) problems.push(`${where} End does not reach the bottom`);
      for (const key of ['ArrowUp', 'PageUp', 'Home']) if ((await top()) && (await press(key)) >= 0) problems.push(`${where} ${key} does not scroll up`);
      if (await top()) problems.push(`${where} Home does not reach the top`);
      await page.context().close();
    }
    return { problems };
  };

  checks['menu'] = async () => {
    const problems = [];
    let count = 0;
    for (const { build, route, where } of everyPage)
      for (const width of [360, 1440]) {
        const page = await open(build, route, width, 740);
        const links = page.locator('header nav a');
        const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute('href')));
        for (const [i, href] of hrefs.entries()) {
          await page.goto(build.url + route);
          await links.nth(i).click();
          await page.waitForURL(new URL(href, build.url + route).href, { timeout: 5000 }).catch(() => {});
          await settled(page);
          const url = new URL(page.url());
          const wanted = new URL(href, build.url + route);
          if (url.pathname + url.hash !== wanted.pathname + wanted.hash) problems.push(`${where} at ${width}px: ${href} goes to ${url.pathname}${url.hash}`);
          const seen = await page.evaluate((id) => {
            const r = (id ? document.getElementById(id) : document.querySelector('h1'))?.getBoundingClientRect();
            return Boolean(r && r.top < innerHeight * 0.9 && r.bottom > 0);
          }, wanted.hash.slice(1));
          if (!seen) problems.push(`${where} at ${width}px: ${href} does not bring its section into view`);
          count++;
        }
        await page.context().close();
      }
    return { problems, note: `${count} clicks` };
  };

  checks['javascript'] = async () => {
    const problems = [];
    const sizes = {};
    let largest = ['', 0];
    for (const { build, route, where } of everyPage) {
      const page = await open(build, route, 1440, 900);
      const scripts = await page.evaluate(() => ({
        inline: [...document.scripts].filter((s) => !s.src && !/json/.test(s.type)).map((s) => s.textContent),
        loaded: performance.getEntriesByType('resource').filter((r) => /\.m?js(\?|$)/.test(r.name) || r.initiatorType === 'script').map((r) => r.name),
      }));
      let bytes = gzipSync(scripts.inline.join('\n')).length * (scripts.inline.length > 0);
      for (const url of new Set(scripts.loaded)) {
        if (!url.startsWith(build.url)) { problems.push(`${where} loads an outside script: ${url}`); continue; }
        bytes += gzipSync(await readFile(join(build.dist, new URL(url).pathname))).length;
      }
      if (bytes > 30 * 1024) problems.push(`${where} sends ${(bytes / 1024).toFixed(1)} KB of compressed JavaScript, limit 30 KB`);
      if (bytes > largest[1]) largest = [where, bytes];
      sizes[where] = `${(bytes / 1024).toFixed(1)} KB`;
      await page.context().close();
    }
    // The code for copying and for the page change, measured alone.
    const transition = gzipSync((await readFile('src/lib/transition.js', 'utf8')).replace(/^\s*\/\/.*\n/gm, '')).length;
    const bundled = await rolldown({ input: 'src/scripts/code.ts' });
    const { output } = await bundled.generate({ minify: true });
    const own = transition + gzipSync(output[0].code).length;
    if (own > 3 * 1024) problems.push(`the code for copying and the page change is ${own} bytes, limit 3072`);
    return { problems, note: `largest ${largest[0]} ${(largest[1] / 1024).toFixed(1)} KB compressed; copying and page change ${(own / 1024).toFixed(1)} KB` , details: sizes};
  };

  checks['no-javascript'] = async () => {
    const problems = [];
    for (const { build, route, where } of everyPage) {
      const page = await open(build, route, 360, 740, { javaScriptEnabled: false });
      // Scroll-driven motion may start an element hidden, so look at each one on screen.
      const texts = page.locator('main :is(h1, h2, h3, p, li, dt, dd, a, figcaption, blockquote, th, td, pre, code):not(.visually-hidden):not(.visually-hidden *)');
      // On a phone, the design leaves out the line under the suggested post, and one of a project's two pictures.
      const leftOut = '.next-post .post-words > p:last-child';
      const count = await texts.count();
      for (let i = 0; i < count; i++) {
        const element = texts.nth(i);
        await element.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
        const hidden = await element.evaluate((e, leftOut) => {
          if (e.matches(leftOut)) return null;
          const box = e.getBoundingClientRect();
          let opacity = 1;
          for (let n = e; n; n = n.parentElement) opacity *= parseFloat(getComputedStyle(n).opacity);
          return !e.checkVisibility({ visibilityProperty: true }) || opacity < 0.9 || !box.width || !box.height ? e.textContent.trim().slice(0, 50) : null;
        }, leftOut);
        if (hidden) problems.push(`${where} cannot be read without JavaScript: "${hidden}"`);
      }
      if (!count) problems.push(`${where} has no text without JavaScript`);
      await page.context().close();
    }
    return { problems };
  };

  return checks;
}
