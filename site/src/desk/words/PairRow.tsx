/** One thing they said: their words at the left, what came of it at the right, with the film that was made of it. */
import type { State } from '../../../shared/types.ts';
import { goOn } from '../../deck/goOn.ts';
import { wordMark } from '../../deck/last.ts';
import { clipAfter } from '../../film/came.ts';
import type { Index } from '../../film-index.ts';
import { MarkedFrame } from '../../markup/Marked.tsx';
import { SentPictures } from '../../pictures/SentPictures.tsx';
import { when } from '../../ui/format.ts';
import { Mark } from '../../ui/Mark.tsx';
import { AnyFile } from '../../things/AnyFile.tsx';
import { AnyPart } from '../../things/AnyPart.tsx';
import { Clip } from '../../things/Clip.tsx';
import { spokenOf } from '../../things/file-facts.ts';
import { Answered } from '../Answered.tsx';
import type { Pair } from './pairs.ts';

export function PairRow({ pair, film, index, newest }: { pair: Pair; film: State; index: Index; newest: boolean }) {
  const { e } = pair;
  const id = e.links[0] ?? 'film';
  const after = pair.answer === undefined ? undefined : clipAfter(e, index, film.choices, film.waiting)?.file;
  // Only what their words name themselves: here nobody can see that the rest is a guess.
  const spoken = e.file || e.note?.file || e.note?.files ? spokenOf(e, index, film.choices) : [];
  return (
    <article className="word-pair">
      <div className="pair-said">
        <header>
          <AnyPart id={id} as="line" />
          {e.grade && <Mark grade={e.grade} />}
          <time>{when(e.ts, !e.when || e.when.length !== 10)}{wordMark(e) && ` · ${wordMark(e)}`}</time>
        </header>
        <MarkedFrame e={e} />
        {e.body ? <p className="pair-words">{e.body}</p> : !e.note?.marked && !e.pictures && <p className="pair-words quiet">No words.</p>}
        <SentPictures of={e.pictures} />
        {spoken.length > 0 && <ul className="pair-about">{spoken.map((f) => <li key={f}><AnyFile file={f} at={e.note?.second} as="line" /></li>)}</ul>}
        {newest && <button className="goon-in" title="Open your newest words again and add to them" onClick={() => goOn(e.again!)}>Go on</button>}
      </div>
      <div className={`pair-came${pair.open ? ' open' : ''}`}>
        {after && <div className="pair-still"><Clip file={after} as="still" /></div>}
        <div><Answered e={e} film={film} index={index} /></div>
      </div>
    </article>
  );
}
