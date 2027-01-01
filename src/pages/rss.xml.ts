import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getProfile, getWritingPage } from '../lib/content';
import { getPosts, postPath } from '../lib/posts';

export const GET: APIRoute = async ({ site }) => {
  const { name } = await getProfile();
  const { metaDescription } = await getWritingPage();
  return rss({
    title: name,
    description: metaDescription,
    site: site!,
    customData: '<language>en</language>',
    items: (await getPosts()).map((post) => ({
      title: post.data.title,
      description: post.data.summary,
      pubDate: new Date(`${post.data.date}T00:00:00Z`),
      link: postPath(post),
    })),
  });
};
