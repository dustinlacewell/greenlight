/** A page cut into what one can read at a glance: a paragraph, a list item, or one row of a table. Pure. */
import { docstring } from './docstring.ts';
import { what } from './pages.ts';
import { pattern } from './patterns.ts';
import { cells, flat, strip, unix, words } from './text.ts';

/** `fault`: it tells what goes wrong. `line`: the first is 1. */
export interface Passage { line: number; heading: string; text: string; fault: boolean }
export interface Cut { title: string; what: string; passages: Passage[] }

const FAULT = pattern(String.raw`\b(faults?|wrong|troubles?|symptoms?|traps?|beware|fails?|failed|refused if|cost us|what we learned|learned here|bites?|sick)\b`, 'i');
const FAULT_TABLE = /^\|\s*(what was seen|sign|you see|trouble|fault|symptom|what you see|it looks|what goes wrong)/i;
/** a line that is only a path says nothing */
const PATHS = pattern('`?[\\w.*-]+(?:/[\\w.*-]+)+/?`?', 'g');
/** the lines of a master for programs */
const LABEL = /^(places|program|picture): /;
const ITEM = /^(?:\s*(?:[-*+] |\d+[.)] )|\*\*\d\d:\d\d )/;
const FEWEST_WORDS = 4;

/** The first passage is the `what:` line, so that a page is found by what it is. `name` is its path. */
export function passagesOf(name: string, text: string): Cut {
  const page = name.endsWith('.py') ? docstring(text) : unix(text);
  const lines = page.split('\n');
  const start = belowTheHead(lines);
  const about = lines.slice(0, start).some((line) => line.startsWith('what:')) ? what(page) : '';
  const allFaults = FAULT.test(name.slice(name.lastIndexOf('/') + 1).replaceAll('-', ' '));
  let [title, heading, inFaults] = ['', '', false];
  /** undefined outside of a table, true in one of faults */
  let inTable: boolean | undefined;
  const out: Passage[] = [];
  for (const { line, kind, words: said } of blocksOf(lines, start)) {
    if (kind === 'heading') {
      [title, heading, inFaults, inTable] = [title || said, said, FAULT.test(said), undefined];
      continue;
    }
    let shown = said;
    if (kind === 'row') {
      if (/^[|\-: ]*$/.test(said)) continue;
      if (inTable === undefined) { inTable = FAULT_TABLE.test(said); continue; } // the row with the names of the columns
      shown = cells(said).filter(Boolean).join(' | ');
    } else inTable = undefined;
    if (!LABEL.test(shown) && words(shown.replace(PATHS, '')).length >= FEWEST_WORDS) out.push({ line, heading, text: shown, fault: inFaults || allFaults || !!inTable });
  }
  return { title, what: about, passages: [...(about ? [{ line: 1, heading: title, text: about, fault: false }] : []), ...out] };
}

/** How many lines the head between two --- takes. */
function belowTheHead(lines: string[]): number {
  if (strip(lines[0]) !== '---') return 0;
  const end = lines.slice(1, 60).findIndex((line) => strip(line) === '---');
  return end < 0 ? 0 : end + 2;
}

interface Block { line: number; kind: 'heading' | 'row' | 'text'; words: string }
/** Code between ``` stays in one block. */
function blocksOf(lines: string[], start: number): Block[] {
  const out: Block[] = [];
  let [held, first, code]: [string[], number, boolean] = [[], 0, false];
  const whole = () => {
    if (held.length) out.push({ line: first, kind: 'text', words: flat(held.join(' ')) });
    held = [];
  };
  for (let n = start + 1; n <= lines.length; n++) {
    const line = lines[n - 1];
    const bare = strip(line);
    if (bare.startsWith('```')) code = !code;
    const heading = code ? null : /^#+ +([^\n]*)/.exec(line);
    if (heading) {
      whole();
      out.push({ line: n, kind: 'heading', words: strip(heading[1]) });
    } else if (!code && bare.startsWith('|')) {
      whole();
      out.push({ line: n, kind: 'row', words: bare });
    } else {
      if (!code && (!bare || ITEM.test(line))) whole();
      if (!bare) continue;
      if (!held.length) first = n;
      held.push(bare);
    }
  }
  whole();
  return out;
}
