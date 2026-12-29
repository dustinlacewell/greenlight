/** The job that made a file, and its name. Pure. */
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
