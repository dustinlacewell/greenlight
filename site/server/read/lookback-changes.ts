/** What a look-back says was changed because of it: "changed: `path`, what it does now". Pure. */
import { flat } from '../../../core/formats/text.ts';

/** `named`: the page as it stands there, which may be short for its path; `does`: what the look-back says of it. */
export interface NamedChange { named: string; does?: string }

const PATH = '`?((?:[\\w.-]+/)+[\\w.-]*|[\\w-]+\\.(?:md|py|cuh?|c|ts|js|sh|json))`?';
const FIRST = new RegExp(`^${PATH}`);
const NEXT = new RegExp(`^(?:,? and|,) ${PATH}`);
/** One thing said in the page: a list item or a paragraph, on one line. */
const pieces = (body: string) => body.split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.) )/).map(flat);

/** Where in the page it stands says nothing to who has not opened it. */
const SPOT = /^(?:(?:part \d+|(?:first|last) (?:part|paragraph|line))(?:[,:] *|$))+/i;

/** The first sentence, without the marks around it. One that speaks of a further page does not tell of this one. */
function words(rest: string): string | undefined {
  const first = rest.replace(/^[\s,:;.(]+/, '').split(/(?<=[.!?]["”)]?) +(?=[A-Z"“])/)[0];
  if (/[\w-]\.(?:md|py|cuh?|ts|sh)\b/.test(first)) return;
  const said = first.replace(/[*`]/g, '').replace(/[\s.,;:)]+$/, '').replace(/^["“]([^"“”]*)["”]$/, '$1').replace(SPOT, '').trim();
  return said ? said.charAt(0).toUpperCase() + said.slice(1) : undefined;
}

export function readChanges(body: string): NamedChange[] {
  const out: NamedChange[] = [];
  for (const piece of pieces(body)) for (const tail of piece.split(/\bchanged: */i).slice(1)) {
    const again = /^the same page\b/i.exec(tail);
    const last = out.at(-1)?.named;
    const found = again && last ? [last] : [];
    let rest = again ? tail.slice(again[0].length) : tail;
    for (let m = again ? null : FIRST.exec(rest); m; m = NEXT.exec(rest)) {
      found.push(m[1].replace(/[./]+$/, ''));
      rest = rest.slice(m[0].length);
    }
    const does = words(rest);
    out.push(...found.map((named) => ({ named, ...(does ? { does } : {}) })));
  }
  return out;
}

/** The last paragraph, for the patron: "We learned ..., so from now on ...". */
export const readLearned = (body: string): string | undefined =>
  pieces(body).findLast((p) => /^[*_"]*we learned\b/i.test(p))?.replace(/[*_`]/g, '');
