/** Their last word, one tap from being gone on with. */
import type { Entry } from '../../shared/types.ts';
import { when } from '../ui/format.ts';
import { TinyPictures } from '../pictures/TinyPictures.tsx';
import { goOn } from './goOn.ts';
import { tail, wordMark } from './last.ts';

export function LastWord({ entry, slim }: { entry?: Entry; slim?: boolean }) {
  if (!entry?.again) return null;
  const mark = wordMark(entry);
  return (
    <button className={`lastword${slim ? ' slim' : ''}${entry.again.writing ? ' half' : ''}`} onClick={() => goOn(entry.again!)}>
      <small>{entry.again.writing ? 'Not finished?' : 'Your last words'}{!slim && ` · ${[when(entry.ts, !entry.when || entry.when.length !== 10), mark].filter(Boolean).join(' · ')}`}</small>
      <span>{tail(entry.again.said, slim ? 30 : 60)}<TinyPictures of={entry.pictures} /></span>
      <em>Go on</em>
    </button>
  );
}
