/** The line under a verdict of theirs: what came of it, marked new once, and the film one press away. */
import type { Entry, State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import { useUnseen } from '../seen.ts';
import { Link } from '../ui/Link.tsx';
import { Clip } from '../things/Clip.tsx';
import { plain } from '../ui/words.ts';
import { answerKey, clipAfter } from './came.ts';

export function CameLine({ e, film, index }: { e: Entry; film: State; index: Index }) {
  const { fresh, ref } = useUnseen(answerKey(e), e.came!.ts);
  const after = clipAfter(e, index, film.choices, film.waiting);
  return (
    <div ref={ref} className={`came${fresh ? ' unseen' : ''}`}>
      <b>What came of it{fresh && <em>new</em>}</b>
      <span>{plain(e.came!.words)}</span>
      {after && (after.choice ? <Link to={`/choose/${encodeURIComponent(after.choice)}`}>Choose between them</Link> : <Clip file={after.file} as="line" says="Watch it" />)}
    </div>
  );
}
