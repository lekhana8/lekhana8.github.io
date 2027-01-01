// Runs after check.mjs. Fails while a fact the launch depends on is missing,
// while no post is published, or when the private-terms scan did not run.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readYaml } from './lib/files.mjs';
import { readPosts } from './lib/site.mjs';

const profile = await readYaml('src/content/profile.yaml');
const accenture = await readYaml('src/content/experience/accenture.yaml');
const education = await readYaml('src/content/experience/education.yaml');
const missing = Object.entries({
  'personal email': profile.email,
  'LinkedIn link': profile.linkedin,
  'GitHub link': profile.github,
  'Medium link': profile.medium,
  'Accenture job title': accenture.title,
  'college name': education.college,
  'degree name': education.degree,
}).filter(([, value]) => !value).map(([name]) => name);

const problems = missing.length ? [`missing ${missing.join(', ')}`] : [];

if (!(await readPosts()).some((p) => !p.draft)) problems.push('no post is published');
if (process.env.SHOW_DRAFTS) problems.push('SHOW_DRAFTS is set, so the drafts would be published');

const { results } = JSON.parse(await readFile(join(process.env.REPORT_DIR ?? 'reports', 'check.json'), 'utf8'));
const scan = results.find((r) => r.name === 'private-terms')?.status;
if (scan !== 'PASS') {
  // The list is private, so GitHub never has it. Everywhere else it is required.
  if (scan === 'SKIP' && process.env.GITHUB_ACTIONS === 'true')
    console.log('::warning title=Private terms not checked::The list is not available on GitHub. Run check:release with DENYLIST_FILE before pushing.');
  else problems.push('the private-terms scan did not pass. Set DENYLIST_FILE and run again');
}

if (problems.length) {
  console.error(`Not ready for release: ${problems.join('; ')}`);
  process.exit(1);
}
console.log('Ready for release: all facts are present and a post is published.');
