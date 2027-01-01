import type { ImageMetadata } from 'astro';
import css from '../styles/colors.css?raw';
import { drawingProblem, followsColors, placeDrawing, readColors } from '../../integrations/drawings.mjs';

const colors = readColors(css);
const files = import.meta.glob<ImageMetadata>('/src/content/**/*.{svg,png,jpg,jpeg,webp}', { eager: true, import: 'default' });
const texts = import.meta.glob<string>('/src/content/**/*.svg', { eager: true, import: 'default', query: '?raw' });

/** A picture beside a content file: `folder` is the file's folder inside src/content. */
export function getPicture(folder: string, name: string) {
  const path = `/src/content/${folder}/${name.replace(/^\.\//, '')}`.replace('/./', '/');
  const file = files[path];
  if (!file) throw new Error(`The picture ${path.slice(1)} does not exist`);
  const text = texts[path];
  if (!text || !followsColors(text)) return { file };
  const problem = drawingProblem(text, colors);
  if (problem) throw new Error(`The drawing ${path.slice(1)} ${problem}`);
  return { place: (alt: string, attributes?: string) => placeDrawing(text, alt, attributes) };
}
