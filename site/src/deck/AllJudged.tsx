/** Nothing waits: one film, when the next thing comes, and what came of what they said. */
import { TinyPictures } from '../pictures/TinyPictures.tsx';
import { useRef } from 'react';
import type { State } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { foldCards } from '../../shared/fold.ts';
import { standing } from '../film/standing.ts';
import { HeartOn } from '../heart/Heart.tsx';
import type { Index } from '../film-index.ts';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { Link } from '../ui/Link.tsx';
import { Film } from './Film.tsx';
import { Name } from './Name.tsx';
import { lastWord, stillNear } from './last.ts';
import { LastWord } from './LastWord.tsx';
import { nextLine, outcomes } from './outcomes.ts';

/** One moment of it, however tall the room is: the words below are what they came for. */
const ONE = { width: 1, height: 0 };
const MOST = 8;

export function AllJudged({ film, index }: { film: State; index: Index }) {
  const room = useRef<HTMLDivElement>(null);
  const best = standing(index.shots.flatMap((s) => (s.state === 'dropped' ? [] : s.media)).filter((m) => m.shownAt));
  const said = outcomes(foldCards(film.entries), MOST);
  const word = lastWord(film.entries);
  return (
    <div className="room done" ref={room}>
      {best?.kind === 'video' && <Film key={best.path} media={best} room={ONE} wide={{}} />}
      {best?.kind === 'image' && <HeartOn file={best.path}><div className="whole"><img src={thumbUrl(best.path, best.mtime, 780)} alt="" /></div></HeartOn>}
      <Name title="All judged." line={nextLine(film.inHand, film.dailies)} />
      {!stillNear(word, Date.now()) && <LastWord entry={word} />}
      {said.length > 0 && (
        <section className="outcomes">
          <h2>What came of your words</h2>
          {said.map((o) => {
            const inside = (
              <>
                <small>{o.link ? index.nameOf(o.link) : 'The film'}</small>
                <span className="mine">{o.grade && <b className={`v-${o.grade}`}>{o.grade[0].toUpperCase() + o.grade.slice(1)}. </b>}{o.theirs}<TinyPictures of={o.pictures} /></span>
                <span className={o.ours ? 'ours' : 'ours none'}>{o.ours ?? 'We have it. No answer yet.'}</span>
              </>
            );
            return o.file ? <OpenLink key={o.id} thing={fileThing(o.file)}>{inside}</OpenLink>
              : <Link key={o.id} to={o.link ? index.href(o.link) : '/film'}>{inside}</Link>;
          })}
        </section>
      )}
    </div>
  );
}
