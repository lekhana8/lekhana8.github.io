import { readFileSync, existsSync } from 'node:fs';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { postProcessor } from './integrations/post-rules.mjs';
import posts from './integrations/posts.mjs';

// The only place the site's address is written. Canonical links, share tags,
// image URLs, the feed, the sitemap and robots.txt all come from it.
const site = process.env.SITE_URL || 'https://lekhanaundela.com';

/** A post whose original lives elsewhere stays out of the sitemap. */
function belongsInSitemap(page) {
  const slug = new URL(page).pathname.match(/^\/writing\/([^/]+)\/$/)?.[1];
  const file = slug && new URL(`./src/content/posts/${slug}/index.md`, import.meta.url);
  return !file || !existsSync(file) || !/^canonical:/m.test(readFileSync(file, 'utf8').split(/^---\s*$/m)[1] ?? '');
}

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'always',
  integrations: [posts(), sitemap({ filter: belongsInSitemap })],
  image: { layout: 'constrained' },
  markdown: {
    processor: postProcessor,
    // Writes names such as --astro-code-token-string. Their values are in tokens.css.
    shikiConfig: { theme: 'css-variables' },
  },
});
