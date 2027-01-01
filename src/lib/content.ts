import { getCollection, getEntry, type CollectionEntry, type CollectionKey } from 'astro:content';

/** The one entry of a single-file collection. */
async function single<K extends CollectionKey>(collection: K, id: string) {
  const entry = await getEntry(collection as any, id);
  if (!entry) throw new Error(`src/content/${id}.yaml is missing`);
  return entry.data as Awaited<ReturnType<typeof getCollection<K>>>[number]['data'];
}

export const getProfile = () => single('profile', 'profile');
export const getWritingPage = () => single('writing', 'writing');
export const getAbout = () => single('about', 'about');
export const getWork = () => single('work', 'work');
export type Project = CollectionEntry<'projects'>['data'];
export type Toy = CollectionEntry<'toy'>['data'];

/** The toy, or nothing while src/content/toy.yaml does not exist. */
export const getToy = async () => (await getCollection('toy'))[0]?.data;
export const getNotFound = () => single('notFound', 'not-found');

/** Small words by name. A name that is not in labels.yaml stops the build. */
export async function getLabels() {
  const labels = await single('labels', 'labels');
  return (name: string) => {
    if (!labels[name]) throw new Error(`src/content/labels.yaml has no "${name}"`);
    return labels[name];
  };
}

export async function getProjects() {
  const all = await getCollection('projects', ({ data }) => !data.draft);
  return all.sort((a, b) => a.data.order - b.data.order);
}

export const caseStudyPath = (id: string) => `/work/${id}/`;

export async function emailLink() {
  const { email, contact } = await getProfile();
  const parts = [contact.emailSubject && `subject=${encodeURIComponent(contact.emailSubject)}`, contact.emailOpening && `body=${encodeURIComponent(contact.emailOpening)}`].filter(Boolean);
  return email && `mailto:${email}${parts.length ? `?${parts.join('&')}` : ''}`;
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-09-19" becomes "Sep 2025"; "2019" stays "2019". */
export function formatDate(value: string) {
  const [year, month] = value.split('-');
  return month ? `${months[Number(month) - 1]} ${year}` : year;
}
