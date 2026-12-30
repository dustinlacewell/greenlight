/** departments/production/open/begun.md: who read the vision, the place and the departments before a job (docs/formats/begun.md). Pure. */
import { unix, words } from './text.ts';

export interface Begun { at: string; job: string; place: string; departments: string[] }

export const begunLine = (b: Begun): string => `- ${b.at} | ${b.job} | ${b.place} | ${b.departments.join(' ')}\n`;
/** Newest last. */
export const begun = (page: string): Begun[] => unix(page).split('\n').flatMap((line) => {
  const m = /^- (\S+ \S+) \| (\S+) \| (\S+) \| ([^\n]*)$/.exec(line);
  return m ? [{ at: m[1], job: m[2], place: m[3], departments: words(m[4]) }] : [];
});
/** A job that begins again keeps its name and its place; the newest line counts. */
export const newestBegun = (page: string, job: string): Begun | undefined => begun(page).findLast((b) => b.job === job);
