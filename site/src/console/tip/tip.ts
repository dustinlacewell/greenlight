/** What a tip says and where it stands. Pure. */

/** One line of a tip: the first is its name; "name<tab>value" stands in two columns. */
export interface Line { words: string; value?: string }
export const linesOf = (tip: string): Line[] =>
  tip.split('\n').filter((l) => l.trim()).map((l) => { const [words, value] = l.split('\t'); return value === undefined ? { words } : { words, value }; });
/** What `linesOf` reads. */
export const tipOf = (name: string, ...rows: (string | [string, string] | undefined)[]): string =>
  [name, ...rows.filter((r) => r !== undefined).map((r) => (typeof r === 'string' ? r : r.join('\t')))].join('\n');

interface Box { left: number; top: number; width: number; height: number }
const [GAP, EDGE] = [7, 8];
/** Over the thing, in the middle of it; under it where there is no room; never past the edge of the page. */
export function placeOf(of: Box, tip: { width: number; height: number }, page: { width: number; height: number }): { left: number; top: number } {
  const over = of.top - GAP - tip.height;
  const left = of.left + of.width / 2 - tip.width / 2;
  return { left: Math.round(Math.max(EDGE, Math.min(left, page.width - tip.width - EDGE))), top: Math.round(over >= EDGE ? over : of.top + of.height + GAP) };
}
