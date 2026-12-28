/** What the patron said of a file, and that it went to them: each stands in the conversation at its moment. */
import type { ReactNode } from 'react';
import type { Between } from '../history/around/interleave.ts';
import type { Playback } from '../shot/playback.ts';
import { when } from '../ui/format.ts';
import { plain } from '../ui/words.ts';
import type { FileFacts } from './file-facts.ts';
import { SaidOf } from './SaidOf.tsx';

/** Where only the day is known it stands at the day's end, not before its morning. */
const DAY_END = 24 * 60 * 60_000 - 1;

export function yoursOf({ said, shown }: Pick<FileFacts, 'said' | 'shown'>, playback?: Playback): Between<ReactNode>[] {
  const theirs = said.map((e) => ({
    ts: e.when.length === 10 ? e.ts + DAY_END : e.ts, key: e.id,
    node: <><b className="tk-you">You</b><SaidOf e={e} onJump={playback?.seek} /></>,
  }));
  if (!shown) return theirs;
  return [...theirs, { ts: shown.ts, key: shown.id, node: <><b className="tk-you">Shown to you <time>{when(shown.ts)}</time></b><p>{plain(shown.body)}</p></> }];
}
