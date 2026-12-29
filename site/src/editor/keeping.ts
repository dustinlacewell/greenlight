/**
 * The film as it stands on the page, and what of it the file has. A change shows at once and is saved behind it, one at
 * a time. When the file was changed elsewhere meanwhile, the newer one is taken in: a step like any other, so that undo
 * still has what was here. Pure.
 */
import { begin, redo, same, step, undo, type Cut, type History, type SavedCut } from '../../shared/cut.ts';

export interface Keeping {
  history: History;
  /** what the file has, and its stamp */
  file: Cut;
  stamp: string;
  /** every stamp that was seen here: a state that comes late is no news */
  seen: string[];
  onWay?: Cut;
  /** came while one was on its way */
  held?: SavedCut;
  /** one plain line for the owner */
  said?: string;
  /** the last one was not saved: nothing is sent until there is a new change, or it is tried again */
  stuck?: boolean;
}

export const NEWER = 'The film was changed in another window. This is how it is now.';
export const INSTEAD = 'The film was changed in another window, so your last change was not saved. Undo brings it back.';
const MOST_SEEN = 50;

const bare = ({ scenes, stands }: Cut): Cut => ({ scenes, stands });
export const opened = (cut: SavedCut): Keeping => ({ history: begin(bare(cut)), file: bare(cut), stamp: cut.stamp, seen: [cut.stamp] });
export const nowOf = (k: Keeping): Cut => k.history.now;
export const unsaved = (k: Keeping): boolean => !!k.onWay || !same(k.history.now, k.file);

const moved = (k: Keeping, history: History): Keeping => (history === k.history ? k : { ...k, history, stuck: false, said: undefined });
export const change = (k: Keeping, next: Cut): Keeping => moved(k, step(k.history, next));
/** A change that belongs to the step before it, such as the name of a scene that was just made. */
export const amend = (k: Keeping, next: Cut): Keeping => moved(k, same(next, k.history.now) ? k.history : { ...k.history, now: next });
export const back = (k: Keeping): Keeping => moved(k, undo(k.history));
export const again = (k: Keeping): Keeping => moved(k, redo(k.history));

/** What goes to the file now, if anything. */
export const toSend = (k: Keeping): SavedCut | undefined => (k.onWay || k.stuck || same(k.history.now, k.file) ? undefined : { ...k.history.now, stamp: k.stamp });
export const sent = (k: Keeping): Keeping => ({ ...k, onWay: k.history.now });

const known = (k: Keeping, stamp: string): Keeping => ({ ...k, stamp, seen: [...new Set([...k.seen, stamp])].slice(-MOST_SEEN) });
function letIn(k: Keeping): Keeping {
  const { held, ...rest } = k;
  return held ? arrived(rest, held) : rest;
}
export const saved = (k: Keeping, stamp: string): Keeping => letIn({ ...known(k, stamp), file: k.onWay ?? k.file, onWay: undefined, said: undefined, stuck: false });
/** It was not saved. It stays on the page, and `why` says so. */
export const refused = (k: Keeping, why: string): Keeping => letIn({ ...k, onWay: undefined, said: why, stuck: true });
export const retry = (k: Keeping): Keeping => (k.stuck ? { ...k, stuck: false } : k);

/** A state came from the server. */
export function arrived(k: Keeping, cut: SavedCut): Keeping {
  if (k.onWay) return { ...k, held: cut };
  // While there is no file, the scenes are those of the crew's list, which may change.
  if (!cut.stamp && !k.stamp) return same(cut, k.file) || k.history.past.length ? k : opened(cut);
  if (k.seen.includes(cut.stamp)) return k;
  const lost = !same(k.history.now, k.file);
  const next = { ...known(k, cut.stamp), file: bare(cut), stuck: false };
  return same(k.history.now, cut) ? { ...next, said: undefined } : { ...next, history: step(k.history, bare(cut)), said: lost ? INSTEAD : NEWER };
}
