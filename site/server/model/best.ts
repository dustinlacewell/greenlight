import type { Media } from '../../shared/types.ts';

/** Names makers give to their own trials. They are kept as versions and never chosen as the face of a shot. */
const TRIAL = /(try|stops|raw|sheet|card|tries|twins|frames|crop|stand-?in|compare|false-colour|depth|explore|mask|map)/i;
const newest = (list: Media[]) => [...list].sort((a, b) => (b.shownAt ?? b.mtime) - (a.shownAt ?? a.mtime))[0];

/** The one that stands for a thing: the pick, else what was shown, else what was praised, else the newest. `heard`: a sound may stand for it, too; else only what can be seen. */
export function best(media: Media[], pick?: string, heard = false): Media | undefined {
  const seen = media.filter((m) => heard || m.kind !== 'audio');
  return (
    seen.find((m) => m.path === pick) ??
    newest(seen.filter((m) => m.shownAt && m.grade !== 'refused')) ??
    newest(seen.filter((m) => m.grade === 'loved')) ??
    newest(seen.filter((m) => m.grade === 'liked')) ??
    newest(seen.filter((m) => !TRIAL.test(m.path.slice(m.path.lastIndexOf('/') + 1)))) ??
    newest(seen)
  );
}
