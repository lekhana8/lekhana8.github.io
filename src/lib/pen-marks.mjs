// Pen marks inside an example: ((circled)), __underlined__, ~~struck out~~, **bold**.
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** The text as HTML. `draw` gives the drawing for a name in src/drawings. */
export const penMarks = (text, draw) =>
  escape(text)
    .replace(/\(\((.+?)\)\)/g, (_, t) => `<span class="pen circle">${t}${draw('pen-ring')}</span>`)
    .replace(/__(.+?)__/g, (_, t) => `<span class="pen line">${t}${draw('pen-underline')}</span>`)
    // One drawn line can cross a single word. Longer text gets a line on every row.
    .replace(/~~(.+?)~~/g, (_, t) => (/\s/.test(t) ? `<del class="long">${t}</del>` : `<del><span class="pen strike">${t}${draw('pen-strike')}</span></del>`))
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replaceAll('\n', '<br>');
