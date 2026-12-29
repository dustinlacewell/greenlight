/** One day of the feed: its name, its posts, and at its end the way to all that happened on it. It grows as one reads on. */
import { useState } from 'react';
import type { DayLine } from '../../shared/history.ts';
import type { Thread } from '../../shared/threads.ts';
import { historyAt } from '../history/address.ts';
import { useStories } from '../history/useHistory.ts';
import { dayName, muchIn, nearName } from '../history/words.ts';
import { InSight } from '../ui/InSight.tsx';
import { Link } from '../ui/Link.tsx';
import { plain } from '../ui/words.ts';
import { MadePost } from './MadePost.tsx';
import { Post } from './Post.tsx';
import { itemsOf } from './posts.ts';

const STEP = 6;
const NONE: Thread[] = [];

interface Props {
  day: string;
  threads?: Thread[];
  posted: ReadonlySet<string>;
  /** what the list of days says of it */
  line?: DayLine;
  /** how many posts stood when they left */
  many?: number;
  onMany: (many: number) => void;
  /** the end of it is near */
  onEnd: () => void;
}

export function DayOfFeed({ day, threads = NONE, posted, line, many: kept = STEP, onMany, onEnd }: Props) {
  const { got, lost, none } = useStories(day || undefined);
  const [many, setMany] = useState(kept);
  // What was put up and said stands at once; what else was made that day is told by the server a little later.
  const told = !day || !!got || lost || none;
  const items = itemsOf(threads, got?.stories ?? [], posted);
  const more = many < items.length;
  const on = () => {
    if (!more) return told ? onEnd() : undefined;
    setMany(many + STEP);
    onMany(many + STEP);
  };
  const near = day && nearName(day);
  return (
    <section className="hm-day" data-day={day}>
      <h2>{!day ? 'No date' : near ? <>{near}<small>{dayName(day)}</small></> : dayName(day)}</h2>
      {!told && !threads.length ? <div className="hm-coming" aria-busy="true"><i /><i /></div> : (
        <>
          {items.slice(0, many).map((i) => ('thread' in i ? <Post key={i.id} thread={i.thread} /> : <MadePost key={i.id} story={i.story} made={i.made} day={day} />))}
          {!more && !!got?.besides.length && (
            <div className="hm-besides">
              <h3>Worked on, without a picture yet</h3>
              <ul>{got.besides.map((b) => <li key={b.row}><Link to={historyAt({ day, row: b.row })}><b>{b.name}</b>{b.words && b.words !== b.name && <span>{plain(b.words)}</span>}</Link></li>)}</ul>
            </div>
          )}
          {!more && told && day && <Link className="hm-all" to={historyAt({ day })}>All of this day{line && (line.talks || line.media) ? <small>{muchIn(line)}</small> : null}</Link>}
          <InSight key={`${many} ${items.length} ${told}`} onSight={on} />
        </>
      )}
    </section>
  );
}
