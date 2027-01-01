// Serves the icons that integrations/cards.mjs drew: for old browsers, and for a phone's home screen.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { APIRoute } from 'astro';

export const getStaticPaths = () => ['favicon.ico', 'apple-touch-icon.png'].map((icon) => ({ params: { icon } }));

export const GET: APIRoute = async ({ params }) => new Response(new Uint8Array(await readFile(join(process.env.CARDS_DIR!, params.icon!))));
