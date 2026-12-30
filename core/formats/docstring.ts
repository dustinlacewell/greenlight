/** What a Python program says of itself in the first text it holds. Pure. */
import { unix } from './text.ts';

const BEFORE = /^(?:[ \t\f]*(?:#[^\n]*)?\n)*/;
const OPENS = /^([rRuU]?)("""|'''|"|')/;
const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'", a: '\x07', b: '\b', f: '\f', v: '\v', '\n': '' };

/** Empty where it says nothing. The program itself is not checked. */
export function docstring(program: string): string {
  const text = unix(program);
  const code = text.slice(BEFORE.exec(text)![0].length);
  const opens = OPENS.exec(code);
  if (!opens) return '';
  const [start, raw, quote] = opens;
  let out = '';
  for (let k = start.length; k < code.length; k++) {
    if (code.startsWith(quote, k)) return /^[ \t]*(?:$|[\n;#])/.test(code.slice(k + quote.length)) ? out : '';
    if (code[k] === '\n' && quote.length === 1) return '';
    if (code[k] !== '\\') { out += code[k]; continue; }
    const [taken, said] = raw.toLowerCase() === 'r' ? [2, code.slice(k, k + 2)] : escape(code.slice(k, k + 10));
    out += said;
    k += taken - 1;
  }
  return '';
}

/** How many signs an escape takes, and what it stands for. */
function escape(code: string): [number, string] {
  const number = /^\\(?:x([0-9a-f]{2})|u([0-9a-f]{4})|U([0-9a-f]{8})|([0-7]{1,3}))/i.exec(code);
  if (number) {
    const at = number[4] === undefined ? parseInt(number[1] ?? number[2] ?? number[3], 16) : parseInt(number[4], 8);
    return [number[0].length, at <= 0x10ffff ? String.fromCodePoint(at) : ''];
  }
  return [2, ESCAPES[code[1]] ?? code.slice(0, 2)];
}
