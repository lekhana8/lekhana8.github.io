// The toy's five ordinary rules, in order. It runs once during the build, for the
// example that shows before any script, and then in the browser.
const endings: Record<string, string> = { llc: 'LLC', ltd: 'Ltd', limited: 'Ltd', inc: 'Inc', incorporated: 'Inc', corp: 'Corp', corporation: 'Corp', co: 'Co', company: 'Co', gmbh: 'GmbH' };
const small = ['and', 'of', 'the', 'for'];

/** How a piece of the name is marked: a word with new capitals, something removed, a gap closed, an ending rewritten. */
export type Kind = '' | 'word' | 'cut' | 'gap' | 'end';
export interface Tidied { name: string; rules: number[]; pieces: { text: string; kind: Kind }[] }

function capitals(word: string, index: number) {
  const lower = word.toLowerCase();
  if (index && small.includes(lower)) return lower;
  return lower
    .replace(/(^|-)(\p{L})/gu, (_, dash, letter) => dash + letter.toUpperCase())
    .replace(/(^|-)(\p{L}['’])(\p{L})(?=\p{L})/gu, (_, dash, first, letter) => dash + first + letter.toUpperCase());
}

const ending = (word: string) => {
  const key = word.replace(/\./g, '').toLowerCase();
  return Object.hasOwn(endings, key) ? endings[key] : undefined;
};

export function tidy(raw: string): Tidied {
  const used = new Set<number>();
  const pieces = (raw.match(/\s+|[,;:*"_]+|[^\s,;:*"_]+/g) ?? []).map((text) => ({ text, kind: '' as Kind }));
  const words = pieces.filter((p) => !/^[\s,;:*"_]/.test(p.text));
  const note = (piece: { kind: Kind }, kind: Kind, rule: number) => { piece.kind = kind; used.add(rule); };

  pieces.forEach((p, i) => {
    if (/^\s/.test(p.text) && (p.text.length > 1 || !i || i === pieces.length - 1)) note(p, 'gap', 0);
    if (/^[,;:*"_]/.test(p.text)) note(p, 'cut', 1);
  });

  let end = words.length;
  while (end > 1 && ending(words[end - 1].text)) end--;
  const tail: string[] = [];
  for (const p of words.slice(end)) {
    const word = ending(p.text)!;
    if (word !== p.text) note(p, 'end', 2);
    if (word === tail.at(-1)) note(p, 'cut', 3);
    else tail.push(word);
  }
  const head = words.slice(0, end).map((p, i) => {
    const word = capitals(p.text, i);
    if (word !== p.text) note(p, 'word', 4);
    return word;
  });
  return { name: [...head, ...tail].join(' '), rules: [...used].sort(), pieces };
}

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** The name as typed, with a pen mark on each piece that a rule changed. `marks` holds the drawings. */
export function marked(pieces: Tidied['pieces'], marks: Record<string, string>) {
  let i = 0;
  return pieces.map(({ text, kind }) => (kind ? `<s class="mark-${kind}" style="--i:${i++}">${escape(text)}${marks[kind]}</s>` : escape(text))).join('');
}

export const ruleList = (words: string[]) => words.map((w, i) => `<li style="--i:${i}">${escape(w)}</li>`).join('');
