/** What is wrong with a set of style sheets, one line for each breach. Pure: text in, lines out. */
export interface Sheet { file: string; css: string }

export const LAYERS = ['base', 'parts', 'console', 'pages'];

const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The heads of the blocks that stand in no other block, and of those inside them, with what each block holds. */
function blocks(css: string): { head: string; body: string }[] {
  const found: { head: string; body: string }[] = [];
  let from = 0;
  for (let at = 0; at < css.length; at++) {
    if (css[at] === ';') from = at + 1;
    if (css[at] !== '{') continue;
    let end = at + 1;
    for (let depth = 1; end < css.length && depth; end++) depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
    found.push({ head: css.slice(from, at).trim().replace(/\s+/g, ' '), body: css.slice(at + 1, end - 1) });
    at = end - 1;
    from = end;
  }
  return found;
}

/** Every rule of a sheet, however deep its `@media` or `@layer`. */
const rules = (css: string): { head: string; body: string }[] => blocks(css).flatMap((b) =>
  b.head.startsWith('@keyframes') ? [] : b.head.startsWith('@') && b.body.includes('{') ? rules(b.body) : b.head.startsWith('@') ? [] : [b]);

/** The selectors of a list: a comma inside `:is()` or `:not()` parts nothing. */
function selectors(head: string): string[] {
  const found = [''];
  let depth = 0;
  for (const c of head) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && !depth) found.push('');
    else found[found.length - 1] += c;
  }
  return found.map((s) => s.trim());
}

/** A rule outside of a layer beats every rule inside one. */
const loose = (css: string) => blocks(css).filter((b) => !/^@(layer|property)\b/.test(b.head)).map((b) => b.head);

export function breaches(sheets: Sheet[]): string[] {
  const found = new Set<string>(), homes = new Map<string, Set<string>>();
  for (const { file, css } of sheets) {
    const text = bare(css);
    for (const [, name] of text.matchAll(/@property\s+(--[\w-]+)/g))
      if (!name.slice(2).includes('-')) found.add(`a registered name with no owner in it: ${name} (${file})`);
    for (const head of loose(text)) found.add(`a rule in no layer: ${head} (${file})`);
    for (const [, name] of text.matchAll(/@layer\s+([\w-]+)\s*\{/g))
      if (!LAYERS.includes(name)) found.add(`a layer nobody ordered: ${name} (${file})`);
    for (const { head, body } of rules(text)) {
      for (const [, property] of body.matchAll(/([\w-]+)\s*:[^;{}]*!important/g)) found.add(`!important: ${property} of ${head} (${file})`);
      for (const one of selectors(head)) {
        if (/\.([\w-]+)\.\1(?![\w-])/.test(one)) found.add(`a class doubled to win: ${one} (${file})`);
        if (/^\.[\w-]+$/.test(one)) homes.set(one, (homes.get(one) ?? new Set()).add(file));
      }
    }
  }
  for (const [name, where] of homes)
    if (where.size > 1) found.add(`a class of several files: ${name} (${[...where].sort().join(', ')})`);
  return [...found].sort();
}
