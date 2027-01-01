// Builds the site with the drafts on it, into dist-drafts/. For testing only.
import { build } from 'astro';

process.env.SHOW_DRAFTS = 'true';
await build({ outDir: 'dist-drafts', force: true, logLevel: 'warn' });
