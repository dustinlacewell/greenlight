/** A page's text as blocks: headings, lists in lists, tables, quotes, code. Pure. */
export interface Item { blocks: Block[]; done?: boolean }
export type Block =
  | { t: 'heading'; level: number; text: string }
  | { t: 'text'; text: string }
  | { t: 'list'; from?: number; items: Item[] }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'quote'; blocks: Block[] }
  | { t: 'code'; text: string }
  | { t: 'line' };

const HEADING = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const ITEM = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;
const FENCE = /^\s*(```|~~~)/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const DIVIDES = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-*:?\s*)*\|?\s*$/;
const deep = (line: string) => /^\s*/.exec(line.replaceAll('\t', '    '))![0].length;
const isRow = (line: string) => /^\s*\|/.test(line);

/** Cells between bars. A bar in code or behind a backslash is a letter of its cell; the closing bar may be missing. */
export function cells(line: string): string[] {
  const out = [''];
  let code = false;
  const text = line.trim().replace(/^\|/, '');
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\' && text[i + 1] === '|') { out[out.length - 1] += '|'; i++; continue; }
    if (text[i] === '`') code = !code;
    if (text[i] === '|' && !code) out.push('');
    else out[out.length - 1] += text[i];
  }
  if (out.length > 1 && !out.at(-1)!.trim()) out.pop();
  return out.map((c) => c.trim());
}

const starts = (line: string) => HEADING.test(line) || FENCE.test(line) || ITEM.test(line) || RULE.test(line) || isRow(line) || /^\s*>/.test(line);

function table(lines: string[]): Block {
  const divided = lines.length > 1 && DIVIDES.test(lines[1]);
  const rows = lines.filter((l) => !DIVIDES.test(l)).map(cells);
  const head = divided ? rows.shift()! : [];
  const wide = Math.max(head.length, ...rows.map((r) => r.length));
  const full = (row: string[]) => [...row, ...Array<string>(wide - row.length).fill('')];
  return { t: 'table', head: head.length ? full(head) : [], rows: rows.map(full) };
}

/** The lines that belong to an item: those that stand further in, blank ones between them, and a sentence that runs on. */
function itemAt(lines: string[], at: number, indent: number): { own: string[]; next: number } {
  const own = [ITEM.exec(lines[at])![3]];
  let i = at + 1;
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      const next = lines.slice(i).find((l) => l.trim());
      if (next === undefined || deep(next) <= indent) break;
      own.push('');
    } else if (deep(line) > indent) own.push(line.replaceAll('\t', '    ').slice(Math.min(deep(line), indent + 2)));
    else if (!lines[i - 1].trim() || starts(line)) break;
    else own.push(line.trim());
  }
  return { own, next: i };
}

function list(lines: string[], at: number): { block: Block; next: number } {
  const first = ITEM.exec(lines[at])!;
  const indent = deep(lines[at]);
  const counted = /\d/.test(first[2]);
  const items: Item[] = [];
  let i = at;
  while (i < lines.length) {
    const m = ITEM.exec(lines[i]);
    if (!m || deep(lines[i]) !== indent || /\d/.test(m[2]) !== counted) break;
    const { own, next } = itemAt(lines, i, indent);
    const box = /^\[([ xX])\]\s+/.exec(own[0]);
    if (box) own[0] = own[0].slice(box[0].length);
    items.push({ blocks: blocksOf(own.join('\n')), ...(box ? { done: box[1] !== ' ' } : {}) });
    i = next;
    const after = lines.slice(i).findIndex((l) => l.trim());
    if (after > 0 && ITEM.test(lines[i + after]) && deep(lines[i + after]) === indent) i += after;
  }
  return { block: { t: 'list', items, ...(counted ? { from: parseInt(first[2], 10) } : {}) }, next: i };
}

export function blocksOf(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out: Block[] = [];
  const run = (from: number, holds: (line: string) => boolean) => {
    let i = from;
    while (i < lines.length && holds(lines[i])) i++;
    return i;
  };
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const heading = HEADING.exec(line);
    if (heading) { out.push({ t: 'heading', level: heading[1].length, text: heading[2] }); i++; continue; }
    if (FENCE.test(line)) {
      const end = run(i + 1, (l) => !FENCE.test(l));
      out.push({ t: 'code', text: lines.slice(i + 1, end).join('\n') });
      i = end + 1;
    } else if (RULE.test(line)) { out.push({ t: 'line' }); i++; } else if (/^\s*>/.test(line)) {
      const end = run(i, (l) => /^\s*>/.test(l));
      out.push({ t: 'quote', blocks: blocksOf(lines.slice(i, end).map((l) => l.replace(/^\s*> ?/, '')).join('\n')) });
      i = end;
    } else if (isRow(line)) {
      const end = run(i, isRow);
      out.push(table(lines.slice(i, end)));
      i = end;
    } else if (ITEM.test(line)) {
      const { block, next } = list(lines, i);
      out.push(block);
      i = next;
    } else {
      const end = Math.max(i + 1, run(i + 1, (l) => !!l.trim() && !starts(l)) );
      out.push({ t: 'text', text: lines.slice(i, end).map((l) => l.trim()).join(' ') });
      i = end;
    }
  }
  return out;
}
