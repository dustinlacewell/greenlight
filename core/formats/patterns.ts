/**
 * Forms that read text of any language. `pattern(String.raw`^- \[( |x)\] (\w+)$`, 'm')`: `\w`, `\s` and `\b` know every
 * letter and every blank, `.` ends at nothing but a line end, and `^` and `$` stand at line ends only with `m`.
 * Without `m`, `$` also stands before one last line end.
 */
import { BLANK, EDGE, LETTER } from './text.ts';

const OUTSIDE: Record<string, string> = {
  w: `[${LETTER}]`, W: `[^${LETTER}]`, s: `[${BLANK}]`, S: `[^${BLANK}]`, b: EDGE, '-': '-', '"': '"', "'": "'", '`': '`', ' ': ' ',
};
const INSIDE: Record<string, string> = { w: LETTER, s: BLANK, '"': '"', "'": "'", '`': '`', ' ': ' ' };
const LINES: Record<string, string> = { '^': '(?<![^\\n])', $: '(?![^\\n])' };
const WHOLE: Record<string, string> = { '^': '(?<![^])', $: '(?=\\n?(?![^]))' };

/** `flags`: `g`, `i`, `m`, and `s`, with which `.` is every sign. `[\W...]` is not understood. */
export function pattern(source: string, flags = ''): RegExp {
  const ends = flags.includes('m') ? LINES : WHOLE;
  const any = flags.includes('s') ? '[^]' : '[^\\n]';
  let [out, within] = ['', false];
  for (let k = 0; k < source.length; k++) {
    const sign = source[k];
    if (sign === '\\') {
      const next = source[++k];
      if (within && next === 'W') throw new Error('pattern: \\W inside of [ ]');
      out += (within ? INSIDE : OUTSIDE)[next] ?? `\\${next}`;
    } else if (within) {
      within = sign !== ']';
      out += sign === '[' ? '\\[' : sign;
    } else {
      within = sign === '[';
      out += sign === '.' ? any : ends[sign] ?? sign;
      if (within && source[k + 1] === '^') out += source[++k];
      if (within && source[k + 1] === ']') out += `\\${source[++k]}`;
    }
  }
  return new RegExp(out, `u${flags.replace(/[ms]/g, '')}`);
}

/** All finds, each as its groups; the whole find where the form has no group. */
export const every = (form: RegExp, text: string): RegExpMatchArray[] => [...text.matchAll(form)];

/** A name with `*`, `?` and `[ab]` in it, for the whole of a path or of one part of it; `*` also takes a slash. */
export function glob(form: string): RegExp {
  let out = '';
  for (let k = 0; k < form.length; k++) {
    const end = form[k] === '[' ? form.indexOf(']', k + (form[k + 1] === '!' ? 3 : 2)) : -1;
    if (end > 0) {
      const held = form.slice(k + 1, end).replace(/[\\[\]&^]/g, '\\$&');
      out += held.startsWith('!') ? `[^${held.slice(1)}]` : `[${held}]`;
      k = end;
    } else out += form[k] === '*' ? '[^]*' : form[k] === '?' ? '[^]' : form[k].replace(/[.+^${}()|[\]\\/]/, '\\$&');
  }
  return new RegExp(`^(?:${out})$`, 'u');
}
