/** One thing they said, where it stands among others: their mark, the second it is about, the words, and what came of it. */
import type { Entry } from '../../shared/types.ts';
import { Answered } from '../desk/Answered.tsx';
import { MarkedFrame } from '../markup/Marked.tsx';
import { SentPictures } from '../pictures/SentPictures.tsx';
import { length, when } from '../ui/format.ts';
import { Mark } from '../ui/Mark.tsx';
import { useHere } from './here.tsx';

/** `whole`: the frame they drew on is large beside it already. */
export function SaidOf({ e, onJump, whole }: { e: Entry; onJump?: (second: number) => void; whole?: boolean }) {
  const { film, index } = useHere();
  const second = e.note?.second;
  return (
    <article className="opened-said">
      <header>
        {e.grade && <Mark grade={e.grade} />}
        {second !== undefined && (whole || !e.note?.marked) && <button disabled={!onJump} onClick={() => onJump?.(second)} title="Go to this second">at {length(Math.floor(second))}</button>}
        <time>{when(e.ts, e.when.length !== 10)}</time>
      </header>
      {!whole && <MarkedFrame e={e} />}
      {e.body && <p>{e.body}</p>}
      <SentPictures of={e.pictures} />
      <Answered e={e} film={film} index={index} />
    </article>
  );
}
