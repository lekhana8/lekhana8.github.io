// Runs every automated benchmark on the two built sites: dist/, which is the real
// one, and dist-drafts/, which also holds the drafts.
//   node scripts/check.mjs                     everything
//   node scripts/check.mjs --only=axe,links    some checks, while fixing
// DENYLIST_FILE points at a private list of forbidden terms, one per line.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { browserChecks } from './checks/browser.mjs';
import { buildChecks } from './checks/builds.mjs';
import { lighthouseChecks } from './checks/lighthouse.mjs';
import { pageChecks } from './checks/pages.mjs';
import { postChecks } from './checks/posts.mjs';
import { launch } from './lib/browser.mjs';
import { serve } from './lib/server.mjs';
import { readBuild, readPosts } from './lib/site.mjs';

const reports = process.env.REPORT_DIR ?? 'reports';
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
await mkdir(reports, { recursive: true });

const posts = await readPosts();
const load = async (name, dist, label, own) => {
  const site = await serve(dist);
  return { ...(await readBuild(name, dist)), label, posts: own, url: site.url, close: site.close };
};
const real = await load('real', 'dist', '', posts.filter((p) => !p.draft));
const drafts = await load('drafts', 'dist-drafts', 'with drafts, ', posts);
const builds = [real, drafts];
const everyPage = builds.flatMap((build) => build.pages.map((route) => ({ build, route, where: `${build.label}${route}` })));

const browser = await launch();
const external = new Set();
const shared = {
  real, drafts, builds, everyPage, reports, external,
  async open(build, route, width, height, options = {}) {
    const context = await browser.newContext({ viewport: { width, height }, ...options });
    const page = await context.newPage();
    await page.goto(build.url + route, { waitUntil: 'load' });
    return page;
  },
  /** Waits until the page has stayed still for a quarter of a second. */
  settled: (page) =>
    page.evaluate(() => new Promise((done) => {
      const end = performance.now() + 5000;
      let last = scrollY;
      let since = performance.now();
      const look = () => {
        const now = performance.now();
        if (scrollY !== last) [last, since] = [scrollY, now];
        if (now - since > 250 || now > end) done();
        else setTimeout(look, 50);
      };
      look();
    })),
  showLazyPictures: (page) =>
    page.evaluate(async () => {
      for (const image of document.images) image.loading = 'eager';
      await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
    }),
};

const results = [];
async function run([name, check]) {
  const started = Date.now();
  let r;
  try {
    const { problems = [], note = '', skipped = false, details } = await check();
    r = { name, status: skipped ? 'SKIP' : problems.length ? 'FAIL' : 'PASS', note, problems, details };
  } catch (error) {
    r = { name, status: 'FAIL', note: 'the check itself stopped', problems: [String(error.stack ?? error).slice(0, 600)] };
  }
  r.seconds = Math.round((Date.now() - started) / 100) / 10;
  results.push(r);
  console.log([`${r.status}  ${name}${r.note ? `  (${r.note})` : ''}`, ...r.problems.map((p) => `      ${p}`)].join('\n'));
}

const wanted = (checks) => Object.entries(checks).filter(([name]) => !only || only.includes(name));
const pool = async (queue, size) => {
  const work = async () => { for (let next; (next = queue.shift()); ) await run(next); };
  await Promise.all(Array.from({ length: size }, work));
};

// The checks only read, so several run side by side. Those that build the site
// again take turns, and Lighthouse runs alone because it measures speed. Scrolling
// runs alone too: now and then, a browser busy with other pages ignores a key.
await pool(wanted(pageChecks(shared)), 1);
const { scrolling, ...others } = browserChecks(shared);
await Promise.all([
  pool(wanted({ ...others, ...postChecks(shared) }), 3),
  pool(wanted(buildChecks(shared)), 1),
]);
await pool(wanted({ scrolling }), 1);
await browser.close();
await pool(wanted(lighthouseChecks(shared)), 1);
builds.forEach((b) => b.close());

const count = (status) => results.filter((r) => r.status === status).length;
const summary = `${count('PASS')} passed, ${count('FAIL')} failed, ${count('SKIP')} skipped`;
console.log(`\n${summary}`);
await writeFile(join(reports, only ? 'check-partial.json' : 'check.json'), JSON.stringify({ summary, results, external: [...external] }, null, 2));
process.exitCode = count('FAIL') ? 1 : 0;
