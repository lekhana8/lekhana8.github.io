// What the checks look at: the built folders, their pages, and the posts as
// they are on disk, read without the site's own code.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parse } from 'node-html-parser';
import { parse as yaml } from 'yaml';
import { walk } from './files.mjs';

/** One built folder: its files, and its pages by address. */
export async function readBuild(name, dist) {
  const files = await walk(dist);
  const docs = new Map();
  for (const f of files.filter((f) => f.endsWith('.html')))
    docs.set('/' + relative(dist, f).replace(/index\.html$/, ''), parse(await readFile(f, 'utf8'), { comment: false, blockTextElements: { script: true, style: true, pre: false } }));
  return { name, dist, files, docs, pages: [...docs.keys()].filter((r) => r !== '/404.html').sort() };
}

/** Every post file, newest first: { slug, dir, data, body, draft }. */
export async function readPosts() {
  const root = 'src/content/posts';
  if (!existsSync(root)) return [];
  const posts = [];
  for (const slug of await readdir(root)) {
    const file = join(root, slug, 'index.md');
    if (!existsSync(file)) continue;
    const [, head, body] = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const data = yaml(head);
    posts.push({ slug, dir: join(root, slug), data, body, draft: data.draft === true });
  }
  const rank = (p) => [-Number(String(p.data.date).replaceAll('-', '')), p.data.order ?? 1e9, p.slug];
  return posts.sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    const i = x.findIndex((v, n) => v !== y[n]);
    return i < 0 ? 0 : x[i] < y[i] ? -1 : 1;
  });
}

/** The code blocks of a post, exactly as written. */
export const codeBlocks = (body) => [...body.matchAll(/^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^\1[ \t]*$/gm)].map((m) => m[2].replace(/\n$/, ''));

/** Text with straight quotes and single spaces, to compare the words of two texts. */
export const plain = (text = '') => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

export const postRoute = (slug) => `/writing/${slug}/`;
export const pageName = (route) => (route === '/' ? 'home' : route.split('/').filter(Boolean).join('-'));
