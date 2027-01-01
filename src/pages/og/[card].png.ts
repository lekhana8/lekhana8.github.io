// Serves the sharing images that integrations/cards.mjs drew, for the pages that exist.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import { getProjects } from '../../lib/content';
import { getPosts } from '../../lib/posts';

export async function getStaticPaths() {
  const posts = (await getPosts()).map((p) => p.id);
  const studies = (await getProjects()).filter((p) => p.data.caseStudy).map((p) => p.id);
  return ['home', ...(posts.length ? ['writing'] : []), ...studies, ...posts].map((card) => ({ params: { card } }));
}

export const GET: APIRoute = async ({ params }) => {
  const image = await readFile(join(process.env.CARDS_DIR!, `${params.card}.png`));
  return new Response(new Uint8Array(image), { headers: { 'content-type': 'image/png' } });
};
