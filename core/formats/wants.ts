/** vision/wants.md: what each maker wants of their own, signed by the director (docs/formats/wants.md). Pure. */
import { unix } from './text.ts';

export interface Want { at: string; job: string; words: string; signed: boolean; line: string }

export const wants = (page: string): Want[] => unix(page).split('\n').flatMap((line) => {
  const m = /^- \[( |x)\] (\S+ \S+) \| (\S+) \| ([^\n]*)$/.exec(line);
  return m ? [{ at: m[2], job: m[3], words: m[4], signed: m[1] === 'x', line }] : [];
});
