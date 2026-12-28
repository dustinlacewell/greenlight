/** Which talk worked on which work, and on which part of it. Pure. */
import type { TalkRow } from './studio-talks.ts';
import { isCritic } from './studio-talks.ts';

/** The piece a talk was about: that of the first thing it names, briefs passed over. */
export function homeOf(row: Pick<TalkRow, 'works'>): string | undefined {
  const lead = row.works.find((w) => !/\/brief(\.md)?$/.test(w));
  const m = lead && /^areas\/([\w-]+)\/([\w-]+)(?:\/|$)/.exec(lead);
  return m ? `${m[1]}/${m[2]}` : undefined;
}

export const after = (title: string) => title.slice(title.indexOf(':') + 1).trim();
/** Who made something, the first first: whoever only judged is left out. */
export const makersOf = (rows: TalkRow[]): TalkRow[] => rows.filter((r) => !isCritic(r.title)).sort((a, b) => a.start.localeCompare(b.start));

export interface Part { folder: string; talks: TalkRow[] }
/**
 * The parts of a work: each maker's folder is the one their talk's title names, else the
 * first folder they name. Talks on one folder are one part: a second maker goes on with the first one's work.
 * `dirs`: the folders there are, by their short names (areas/harbour/first-boat).
 */
export function parts(rows: TalkRow[], work: string, dirs: string[]): Part[] {
  const home = `areas/${work}`;
  const out: Part[] = [];
  const titled = (title: string, dir: string) => {
    const name = dir.slice(dir.lastIndexOf('/') + 1).replace(/y$/, '');
    return name.length > 2 && title.toLowerCase().includes(name.toLowerCase());
  };
  for (const r of rows) {
    const mine = r.works.filter((w) => dirs.includes(w) && !/\/brief$/.test(w));
    const inside = mine.filter((w) => w.startsWith(`${home}/`));
    const folder = inside.find((w) => titled(after(r.title), w)) ?? mine.find((w) => w !== home && titled(after(r.title), w))
      ?? (mine.includes(home) ? home : mine[0] ?? home);
    const have = out.find((p) => p.folder === folder);
    if (have) have.talks.push(r);
    else out.push({ folder, talks: [r] });
  }
  return out;
}

/** The moment of an hour said in a talk that began at `start` ("2026-12-26 19:17"): past midnight is the next day. */
export function moment(start: string, hour: string): number {
  const at = new Date(`${start.slice(0, 10)}T${hour}`).getTime();
  return hour < start.slice(11, 16) ? at + 86_400_000 : at;
}
export const hourOf = (ms: number): string => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
