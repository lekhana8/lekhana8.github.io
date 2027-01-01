// Lighthouse, on the pages that stand for the rest. It must run alone.
import lighthouse from 'lighthouse';
import { launch as launchChrome } from 'chrome-launcher';
import { chromePath } from '../lib/browser.mjs';
import { postRoute } from '../lib/site.mjs';

export function lighthouseChecks({ drafts }) {
  const checks = {};
  // The build with drafts holds every page of the real one.
  const [newest] = drafts.posts;
  const longest = [...drafts.posts].sort((a, b) => b.body.length - a.body.length)[0];
  const studies = drafts.pages.filter((r) => r.startsWith('/work/'));
  const routes = [...new Set(['/', ...(newest ? ['/writing/', postRoute(newest.slug), postRoute(longest.slug)] : []), ...studies])];

  checks['lighthouse'] = async () => {
    const problems = [];
    const scores = [];
    const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
    for (const route of routes) {
      const runs = [];
      for (let i = 0; i < 3; i++) {
        const chrome = await launchChrome({ chromePath: chromePath(), chromeFlags: ['--headless=new'] });
        try {
          const { lhr } = await lighthouse(drafts.url + route, { port: chrome.port, onlyCategories: ['performance', 'accessibility'], logLevel: 'error' });
          if (lhr.runtimeError) throw new Error(lhr.runtimeError.message);
          runs.push(lhr);
        } finally {
          await chrome.kill();
        }
      }
      const score = (c) => Math.round(median(runs.map((r) => r.categories[c].score)) * 100);
      const [performance, accessibility] = [score('performance'), score('accessibility')];
      scores.push(`${route} performance ${performance}, accessibility ${accessibility}`);
      if (performance < 90) problems.push(`${route} performance is ${performance}, needs 90`);
      if (accessibility < 95) problems.push(`${route} accessibility is ${accessibility}, needs 95`);
    }
    return { problems, note: `mobile, median of 3: ${scores.join('; ')}` };
  };

  return checks;
}
