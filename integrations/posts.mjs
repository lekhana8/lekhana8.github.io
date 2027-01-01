// Checks the posts before Astro reads them, and draws the sharing images.
import { existsSync } from 'node:fs';
import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { caseStudySlugs, drawCards } from './cards.mjs';
import { findPostProblems, rootPath } from './post-rules.mjs';

export default function posts() {
  let command;
  let root;
  const cards = async () => {
    process.env.CARDS_DIR = join(root, '.cards');
    return drawCards(root, process.env.CARDS_DIR, { drafts: process.env.SHOW_DRAFTS === 'true' });
  };
  return {
    name: 'posts',
    hooks: {
      'astro:config:setup': (options) => {
        command = options.command;
        if (command === 'dev') process.env.SHOW_DRAFTS ??= 'true';
      },
      'astro:config:done': async ({ config, logger }) => {
        root = rootPath(config.root);
        const reserved = ['home', 'writing', ...(await caseStudySlugs(root)).map((s) => s.slug)];
        const problems = await findPostProblems(root, reserved);
        if (!problems.length) return;
        const message = `Please fix ${problems.length === 1 ? 'this' : `these ${problems.length} things`} in the posts:\n${problems.map((p) => `  - ${p}`).join('\n')}`;
        if (command === 'dev') logger.error(message);
        else throw new Error(message);
      },
      'astro:build:start': async ({ logger }) => {
        logger.info(`${await cards()} sharing images drawn, the rest unchanged`);
      },
      // Astro copies the pictures of every post, drafts too. Remove the ones no page uses.
      'astro:build:done': async ({ dir, logger }) => {
        const out = rootPath(dir);
        const assets = join(out, '_astro');
        if (!existsSync(assets)) return;
        const text = (await Promise.all((await readdir(out, { recursive: true })).filter((f) => /\.(html|css|js|xml)$/.test(f)).map((f) => readFile(join(out, f), 'utf8')))).join('\n');
        const unused = (await readdir(assets)).filter((f) => /\.(svg|png|jpe?g|webp|avif|gif)$/.test(f) && !text.includes(f));
        for (const f of unused) await rm(join(assets, f));
        if (unused.length) logger.info(`${unused.length} pictures that no page uses were left out`);
      },
      'astro:server:start': async ({ logger }) => {
        await cards().catch((error) => logger.warn(`The sharing images could not be drawn: ${error.message.split('\n')[0]}`));
      },
    },
  };
}
