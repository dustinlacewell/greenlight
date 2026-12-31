/** How a file is shown: from this machine, or, to a visitor from outside, a film only through YouTube. Pure. */
import type { MediaKind } from '../../../core/formats/kinds.ts';
import type { OnYoutube } from '../../shared/types.ts';

export type Showing =
  | { how: 'file' }
  /** YouTube's player in the page */
  | { how: 'player'; id: string; url: string }
  /** a still and a button that opens YouTube */
  | { how: 'link'; url: string }
  | { how: 'absent' };

/** `away`: films are watched on YouTube here. */
export function showing(kind: MediaKind, away: boolean, upload?: OnYoutube): Showing {
  if (kind !== 'video' || !away) return { how: 'file' };
  if (!upload) return { how: 'absent' };
  // A private video does not play inside another page: only "unlisted" gets the player.
  return upload.view === 'unlisted' && upload.id ? { how: 'player', id: upload.id, url: upload.url } : { how: 'link', url: upload.url };
}

/** It plays inside the page, so it can be stopped and asked for its second. */
export const playsHere = ({ how }: Showing): boolean => how === 'file' || how === 'player';

/** Whether the bar under a file has the button to draw on it: a picture always, a film where it plays here. */
export const drawsUnder = (kind: MediaKind, shown: Showing): boolean => kind === 'image' || (kind === 'video' && playsHere(shown));
