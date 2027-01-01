// The rules for posts: how Markdown becomes HTML, and what stops a build.
// Messages here are read by the person who writes the posts, so they name the
// file and say how to fix it.
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { satteri } from '@astrojs/markdown-satteri';
import { parse } from 'yaml';
import { typeset } from '../src/lib/typeset.mjs';
import { drawingProblem, followsColors, placeDrawing, readColors } from './drawings.mjs';

const colors = readColors(readFileSync(new URL('../src/styles/colors.css', import.meta.url), 'utf8'));

const lineOf = (node) => (node.position?.start?.line ? ` (line ${node.position.start.line} of the text)` : '');

/** Stops with a message that says where the problem is. */
function stop(node, message) {
  throw new Error(`${message}${lineOf(node)}`);
}

/** The HTML of a drawing that follows the site's colors, or nothing for any other picture. */
function drawn(node, ctx) {
  if (!/^\.\/.*\.svg$/.test(node.url) || !ctx.fileURL) return;
  const file = new URL(node.url, ctx.fileURL);
  if (!existsSync(file)) return; // the picture check reports it
  const svg = readFileSync(file, 'utf8');
  if (!followsColors(svg)) return;
  const problem = drawingProblem(svg, colors);
  if (problem) stop(node, `The drawing ${node.url} ${problem}`);
  return placeDrawing(svg, node.alt);
}

const languages = { sh: 'Terminal', bash: 'Terminal', shell: 'Terminal', js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript', html: 'HTML', css: 'CSS', json: 'JSON', yaml: 'YAML', sql: 'SQL', text: 'Text' };
const box = (className, properties = {}) => ({ type: 'paragraph', data: { hName: 'div', hProperties: { className: [className], ...properties } }, children: [] });

const postMarkdown = {
  name: 'post-markdown',
  heading(node) {
    if (node.depth === 1) stop(node, 'The text has a heading with one #. The title is already the main heading, so use ## here');
  },
  image(node) {
    if (!node.alt?.trim()) stop(node, `The picture ${node.url} has no description. Write one between the square brackets: ![What it shows](${node.url})`);
  },
  imageReference(node) {
    stop(node, 'Write pictures as ![What it shows](./picture.png), with the file name in round brackets');
  },
  html(node) {
    stop(node, `The text holds HTML (${node.value.trim().slice(0, 30)}). Posts are plain Markdown, so remove it, or put it in a code block to show it`);
  },
  leafDirective(node) {
    stop(node, `"::${node.name}" is not something a post can use. For a note, write :::note on its own line, then the text, then ::: on its own line`);
  },
  containerDirective(node, ctx) {
    if (node.name !== 'note') stop(node, `":::${node.name}" is not something a post can use. The only one is :::note`);
    ctx.setProperty(node, 'data', { hName: 'aside', hProperties: { className: ['note'], 'aria-label': 'Note' } });
  },
  // A wide table scrolls in its own box, which a keyboard can reach.
  table(node, ctx) {
    ctx.wrapNode(node, box('table', { tabIndex: 0, role: 'region', 'aria-label': 'Table' }));
  },
  // Short code stays on one line. Longer code may break, so that it fits a phone.
  inlineCode(node, ctx) {
    if (node.value.length > 24) ctx.setProperty(node, 'data', { hProperties: { className: ['long'] } });
  },
  blockquote(node, ctx) {
    ctx.setProperty(node, 'data', { hProperties: { className: ['example'] } });
  },
  code(node, ctx) {
    ctx.wrapNode(node, box('code', { 'data-name': languages[node.lang] ?? (node.lang ? node.lang[0].toUpperCase() + node.lang.slice(1) : 'Text') }));
  },
  // ![What it shows](./picture.png "Caption") alone on a line becomes a figure.
  // So does a drawing, with or without a caption.
  paragraph(node, ctx) {
    // A question at the very end gets its own box.
    const parent = ctx.parent(node);
    if (parent?.type === 'root' && ctx.indexOf(node) === parent.children.length - 1 && /\?\s*$/.test(node.children.at(-1)?.value ?? '')) {
      ctx.wrapNode(node, box('closing-question'));
      return;
    }
    const [image] = node.children;
    if (image?.type !== 'image' || !image.alt?.trim()) return; // the image rule reports a missing description
    const drawing = drawn(image, ctx);
    if (node.children.length !== 1) {
      if (drawing) stop(image, `Put the drawing ${image.url} alone on its line, with an empty line before and after it`);
      return;
    }
    if (drawing) {
      const caption = image.title ? `<figcaption>${typeset(image.title).replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</figcaption>` : '';
      ctx.replaceNode(node, { rawHtml: `<figure><div class="frame">${drawing}</div>${caption}</figure>` });
      return;
    }
    if (!image.title) return;
    ctx.replaceNode(node, {
      type: 'paragraph',
      data: { hName: 'figure' },
      children: [
        { ...box('frame'), children: [{ type: 'image', url: image.url, alt: image.alt, title: null }] },
        { type: 'paragraph', data: { hName: 'figcaption' }, children: [{ type: 'text', value: image.title }] },
      ],
    });
  },
};

export const postProcessor = satteri({ features: { directive: true }, mdastPlugins: [postMarkdown] });

const fields = ['title', 'shortTitle', 'summary', 'promise', 'date', 'order', 'updated', 'cover', 'coverAlt', 'coverCaption', 'next', 'canonical', 'firstPublished', 'draft'];
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function isRealDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Every post folder as it is on disk, drafts included: { slug, file, data, body, problem }. */
export async function readPostFiles(root) {
  const dir = join(root, 'src/content/posts');
  if (!existsSync(dir)) return [];
  const posts = [];
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (!entry.isDirectory()) {
      const slug = entry.name.replace(/\.\w+$/, '');
      posts.push({ slug, file: path, problem: `Each post needs its own folder. Move this file to src/content/posts/${slug}/index.md` });
      continue;
    }
    const file = join(path, 'index.md');
    if (!existsSync(file)) {
      posts.push({ slug: entry.name, file: path, problem: 'This folder has no index.md. Name the post’s text file index.md' });
      continue;
    }
    const source = (await readFile(file, 'utf8')).replace(/^\uFEFF/, '');
    const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
    if (!match) {
      posts.push({ slug: entry.name, file, problem: 'The file must start with a line of three hyphens (---), then the fields, then another line of three hyphens' });
      continue;
    }
    try {
      posts.push({ slug: entry.name, file, data: parse(match[1]) ?? {}, body: match[2] });
    } catch (error) {
      const line = error.linePos?.[0]?.line;
      posts.push({ slug: entry.name, file, problem: `The fields at the top cannot be read${line ? `, near line ${line + 1}` : ''}. If a value holds a colon or a quote mark, put the whole value in "double quotes"` });
    }
  }
  return posts;
}

/** Everything wrong with the posts, in plain words. An empty list means they are fine. */
export async function findPostProblems(root, reservedSlugs = []) {
  const posts = await readPostFiles(root);
  const slugs = new Set(posts.map((p) => p.slug));
  const render = await postProcessor.createRenderer({ syntaxHighlight: false });
  const problems = [];

  for (const { slug, file, data, body, problem } of posts) {
    const say = (text) => problems.push(`${relative(root, file)}: ${text}.`);
    if (problem) { say(problem); continue; }
    if (!slugPattern.test(slug)) say(`The folder name becomes the web address, so use only small letters, numbers and single hyphens, such as "my-first-post"`);
    if (reservedSlugs.includes(slug)) say(`The folder name "${slug}" is already used by another page. Choose a different one`);
    if (typeof data !== 'object' || Array.isArray(data)) { say('The fields at the top must be written as "name: value", one on each line'); continue; }

    for (const key of Object.keys(data)) if (!fields.includes(key)) say(`"${key}" is not a field. The fields are ${fields.join(', ')}`);
    for (const [key, limit] of [['title', 91], ['summary', 155]]) {
      const value = data[key];
      if (typeof value !== 'string' || !value.trim()) say(`Add a ${key} at the top, such as "${key}: ..."${value == null ? '' : '. If it is only a number, put it in quotes'}`);
      else if (value.length >= limit) say(`The ${key} has ${value.length} characters. Keep it under ${limit}`);
    }
    if (data.shortTitle != null) {
      if (typeof data.shortTitle !== 'string' || !data.shortTitle.trim()) say('The shortTitle must be a line of text, or be left out. If it is only a number, put it in quotes');
      else if (data.shortTitle.length >= 60) say(`The shortTitle has ${data.shortTitle.length} characters. Keep it under 60`);
    } else if (typeof data.title === 'string' && data.title.length >= 60 && data.title.length <= 90)
      say(`The title has ${data.title.length} characters, and search results cut a title at about 60. Keep the title, and add a shorter one for search results and shared links under it, such as "shortTitle: ..."`);
    if (data.date == null) say('Add a date at the top, written as year-month-day, such as "date: 2027-01-05"');
    else if (!isRealDate(data.date)) say(`The date "${data.date}" is not a real date written as year-month-day, such as 2027-01-05`);
    if (data.updated != null) {
      if (!isRealDate(data.updated)) say(`The updated date "${data.updated}" is not a real date written as year-month-day, such as 2027-01-05`);
      else if (isRealDate(data.date) && data.updated < data.date) say(`The updated date (${data.updated}) is before the date (${data.date}). Correct one of them`);
    }
    if (data.promise != null) {
      const words = typeof data.promise === 'string' ? data.promise.trim().split(/\s+/).filter(Boolean).length : 0;
      if (!words) say('The promise must be a line of text, or be left out');
      else if (words > 20) say(`The promise has ${words} words. Keep it to 20`);
    }
    if (data.order != null && typeof data.order !== 'number') say('Write order as a number, such as "order: 1"');
    if (data.draft !== true) {
      const twin = posts.find((p) => p.slug < slug && p.data && p.data.draft !== true && p.data.date === data.date && p.data.order === data.order);
      if (twin) say(`This post and "${twin.slug}" have the same date, so the site can’t tell which comes first. Add "order: 1" to one and "order: 2" to the other`);
    }
    if (data.cover != null) {
      if (typeof data.cover !== 'string' || !/^\.\/[^/]+\.(svg|png)$/.test(data.cover)) say('Write the cover as "./" and the file name, such as "cover: ./cover.svg". It must be an SVG or PNG in the same folder');
      else if (!existsSync(join(dirname(file), data.cover))) say(`The cover ${data.cover} is not in the post’s folder. Check the spelling, including capital letters`);
      else if (data.cover.endsWith('.svg')) {
        const svg = await readFile(join(dirname(file), data.cover), 'utf8');
        const wrong = followsColors(svg) && drawingProblem(svg, colors);
        if (wrong) say(`The cover ${data.cover} ${wrong}`);
      }
      if (typeof data.coverAlt !== 'string' || !data.coverAlt.trim()) say('A cover needs a coverAlt line that says what the picture shows');
    } else if (data.coverAlt != null) say('There is a coverAlt but no cover. Add the cover or remove coverAlt');
    if (data.next != null) {
      if (!slugs.has(data.next)) say(`"next: ${data.next}" does not match any post. Use the folder name of another post, or remove the line`);
    }
    if (data.canonical != null && !(typeof data.canonical === 'string' && URL.canParse(data.canonical) && data.canonical.startsWith('https://')))
      say('The canonical must be a full web address that starts with https://');
    if (data.firstPublished != null && !(typeof data.firstPublished === 'string' && URL.canParse(data.firstPublished) && /^https:\/\/([\w-]+\.)*medium\.com\//.test(data.firstPublished)))
      say('firstPublished must be the full address of the post on Medium, and start with https://');
    if (data.draft != null && typeof data.draft !== 'boolean') say('Write draft as "draft: true" or "draft: false"');
    if (!body.trim()) say('The post has no text under the fields');

    try {
      const { metadata } = await render.render(body, { frontmatter: {}, fileURL: new URL(`file://${file}`) });
      for (const image of metadata.localImagePaths ?? metadata.imagePaths ?? [])
        if (!existsSync(join(dirname(file), image))) say(`The picture ${image} is not in the post’s folder. Check the spelling, including capital letters`);
    } catch (error) {
      say(error.message.replace(/\.$/, ''));
    }
  }
  return problems;
}

export const rootPath = (url) => fileURLToPath(url);
