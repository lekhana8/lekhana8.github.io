import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse as yaml } from 'yaml';

const skip = new Set(['node_modules', '.git', '.astro', 'reports', 'dist-address', '.variants', '.cards']);

export async function walk(dir, ignore = []) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (skip.has(entry.name) || ignore.includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(path, ignore)));
    else out.push(path);
  }
  return out;
}

export const readYaml = async (path) => yaml(await readFile(path, 'utf8'));

/** Front matter of a Markdown file. */
export const readFrontMatter = async (path) => yaml((await readFile(path, 'utf8')).split(/^---$/m)[1]);
