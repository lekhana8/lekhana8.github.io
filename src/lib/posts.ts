import { getCollection, type CollectionEntry } from 'astro:content';
import { newestFirst, toneAt } from './order.mjs';

export type Post = CollectionEntry<'posts'>;

export const showDrafts = () => process.env.SHOW_DRAFTS === 'true';

/**
 * The posts on the site, newest first. This is the only place that decides what
 * is published: every page, the feed, the sharing images and "read next" use it.
 */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', ({ data }) => !data.draft || showDrafts());
  return posts.sort(newestFirst);
}

export const postPath = (post: Post) => `/writing/${post.id}/`;

/** For search results, shared links and the line in the hello, where a long title would be cut. */
export const shortTitle = (post: Post) => post.data.shortTitle ?? post.data.title;

export const coverTone = (post: Post, posts: Post[]) => toneAt(posts.findIndex((p) => p.id === post.id));

/** The chosen next post if it is published, otherwise the next older one. The oldest leads to the newest. */
export function getNextPost(post: Post, posts: Post[]): Post | undefined {
  const others = posts.filter((p) => p.id !== post.id);
  const chosen = others.find((p) => p.id === post.data.next);
  return chosen ?? posts[posts.findIndex((p) => p.id === post.id) + 1] ?? others[0];
}

/** Whole minutes at 200 words a minute, without the code blocks. */
export function readingMinutes(post: Post) {
  const words = (post.rendered?.html ?? '')
    .replace(/<pre[\s\S]*?<\/pre>/g, ' ')
    .replace(/<\/?(p|h\d|li|ul|ol|blockquote|aside|figure|figcaption|t[dhr]|thead|tbody|table|br|hr)\b[^>]*>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2027-01-05" becomes "January 5, 2027". It reads the text, so no time zone can move the day. */
export function longDate(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  return `${months[month - 1]} ${day}, ${year}`;
}
