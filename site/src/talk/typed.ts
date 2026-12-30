/** What the patron typed: lines that begin with "> " are a quote, as in a letter. Pure. */
export interface Typed { quoted: boolean; text: string }

export function typedOf(words: string): Typed[] {
  const all: Typed[] = [];
  for (const line of words.split('\n')) {
    const quoted = /^>( |$)/.test(line);
    const text = quoted ? line.slice(2) : line;
    const last = all.at(-1);
    if (last?.quoted === quoted) last.text += `\n${text}`;
    else all.push({ quoted, text });
  }
  // An empty line between a quote and the words is the space between them already.
  return all.map((t) => ({ ...t, text: t.text.replace(/^\n+|\n+$/g, '') })).filter((t) => t.text.trim());
}
