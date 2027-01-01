/** Turns straight quotes and apostrophes into curly ones, as Markdown does in the text of a post. */
export const typeset = (text) =>
  text
    .replace(/(^|[\s([{“‘—–-])"/g, '$1“')
    .replaceAll('"', '”')
    .replace(/(^|[\s([{“—–])'(?=\S)/g, '$1‘')
    .replaceAll("'", '’');
