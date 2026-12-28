/** A shot's versions, filed as an editor files dailies: what the patron has had before them, then one bin for each job. Pure. */
import type { Media } from '../../shared/types.ts';
import { byGrade } from '../film/standing.ts';

export interface Bin {
  job: string;
  media: Media[];
  /** its newest picture or film; a bin of sounds only has none */
  face?: Media;
  newest: number;
}
export interface Filed { yours: Media[]; bins: Bin[] }

const LOOSE = 'other';

/** The job folder a file came from: the first folder under the shot's own, else the folder that holds it. */
export function jobOf(path: string, shot: string): string {
  const parts = path.split('/');
  const own = parts.lastIndexOf(shot, parts.length - 2);
  if (own < 0) return parts[parts.length - 2] ?? LOOSE;
  return own < parts.length - 2 ? parts[own + 1] : LOOSE;
}

/** "boat-shed" reads as "Boat shed". */
export const binName = (job: string): string => job.charAt(0).toUpperCase() + job.slice(1).replaceAll('-', ' ');

const newestFirst = (a: Media, b: Media) => b.mtime - a.mtime;

export function file(media: Media[], shot: string, pick?: string): Filed {
  const yours = media.filter((m) => m.shownAt || m.grade || m.path === pick)
    .sort((a, b) => (b.shownAt ?? 0) - (a.shownAt ?? 0) || byGrade(a, b) || newestFirst(a, b));
  const jobs = new Map<string, Media[]>();
  for (const m of [...media].sort(newestFirst)) {
    const job = jobOf(m.path, shot);
    jobs.set(job, [...(jobs.get(job) ?? []), m]);
  }
  const bins = [...jobs].map(([job, list]) => ({ job, media: list, face: list.find((m) => m.kind !== 'audio'), newest: list[0].mtime }));
  return { yours, bins: bins.sort((a, b) => b.newest - a.newest) };
}

/** Each version once, in the order the page shows them: the way the arrow keys walk. */
export const inOrder = ({ yours, bins }: Filed): Media[] => [...new Set([...yours, ...bins.flatMap((b) => b.media)])];
