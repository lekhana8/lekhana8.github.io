// The drawings that belong to the site's look, in src/drawings. Pictures that
// belong to content are in the content folders (see pictures.ts).
import { placeDrawing } from '../../integrations/drawings.mjs';

const texts = import.meta.glob<string>('/src/drawings/*.svg', { eager: true, import: 'default', query: '?raw' });

export function siteDrawing(name: string) {
  const text = texts[`/src/drawings/${name}.svg`];
  if (!text) throw new Error(`src/drawings/${name}.svg does not exist`);
  return text;
}

/** A pen mark or drawing that says nothing on its own, hidden from screen readers. */
export const mark = (name: string, attributes = '') => placeDrawing(siteDrawing(name), '', attributes).replace('class="drawing"', 'class="mark"');

/** A pen mark that stretches to fit what it is drawn around. */
export const stretched = (name: string) => mark(name, 'preserveAspectRatio="none"');
