// Drawings that follow the site's colors. An SVG that uses a name from
// src/styles/colors.css, such as fill="var(--mark)", is written straight into
// the page, because a picture loaded as a file cannot see the page's colors or
// fonts. Every other picture stays an ordinary <img>.

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** The names and values in colors.css, later ones winning: { paper: '#rrggbb', ... }. */
export const readColors = (css) => Object.fromEntries([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

export const followsColors = (svg) => svg.includes('var(--');

/** What stops a drawing from being placed in the page, in plain words, or nothing. `colors` is the color file, read. */
export function drawingProblem(svg, colors) {
  const text = svg.replace(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>/g, '');
  if (!/^\s*<svg[^>]*\sviewBox="[\d.\s-]+"/.test(text)) return 'needs a viewBox, such as viewBox="0 0 400 300", on its first tag';
  if (/<script|<foreignObject|<style|<animate|<set\b/i.test(text)) return 'holds a script, a style or moving parts. Save it as a plain drawing';
  if (/\son\w+\s*=/i.test(text)) return 'holds an event attribute (one that starts with "on"). Remove it';
  if (/\b(?:href|src)\s*=|url\(|@import/i.test(text)) return 'holds a link or points to another file. Remove it';
  if (/\sid\s*=/i.test(text)) return 'holds an id, which could clash with another drawing on the page. Remove it';
  const unknown = [...text.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]).find((name) => !(name in colors));
  if (unknown) return `uses the color name "${unknown}", which is not in src/styles/colors.css`;
  const fixed = text.match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(/i);
  if (fixed) return `holds the fixed color ${fixed[0]}. Use a name from src/styles/colors.css, such as var(--line)`;
}

/** The drawing as HTML for the page. Without a description it is hidden from screen readers. */
export function placeDrawing(svg, alt, attributes = '') {
  const text = svg.replace(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>/g, '').trim();
  const [, x, y, w, h] = text.match(/viewBox="\s*([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)/);
  const role = alt ? `role="img" aria-label="${escape(alt)}"` : 'aria-hidden="true"';
  return text.replace(/^<svg[^>]*>/, `<svg class="drawing" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}" ${role}${attributes && ` ${attributes}`}>`);
}
