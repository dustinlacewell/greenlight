/** The feed: day after day, the newest first; the next day comes when the end of the one before is near. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DayLine } from '../../shared/history.ts';
import { threadsIn } from '../threads/useThreads.ts';
import { useHere } from '../things/here.tsx';
import { Link } from '../ui/Link.tsx';
import { DayOfFeed } from './DayOfFeed.tsx';
import { comeBack, leave, postAt, stand } from './place.ts';
import { byDay, daysIn, filesIn } from './posts.ts';
import type { FeedOf } from './whose.ts';
import '../styles/threads.css';

interface Props { whose: FeedOf; from?: string; lines: DayLine[]; /** what scrolls */ room: HTMLElement; onDay: (day?: string) => void }

export function Feed({ whose, from, lines, room, onDay }: Props) {
  const { film } = useHere();
  const threads = threadsIn(film);
  const [byDays, posted] = useMemo(() => [byDay(whose.has ? threads.filter(whose.has) : threads), filesIn(threads)], [threads, whose.has]);
  const all = daysIn(byDays, lines, from);
  const [at] = useState(() => comeBack(whose.of, from));
  const [days, setDays] = useState(at.days);
  const many = useRef({ ...at.many });
  const shown = useRef(days);
  shown.current = days;

  useLayoutEffect(() => {
    stand(room, at);
    let top = room.scrollTop;
    let post = at.post;
    const look = () => {
      top = room.scrollTop;
      post = postAt(room);
      // The day whose head has gone by, or is in the upper part of the page.
      const line = room.getBoundingClientRect().top + room.clientHeight / 3;
      const heads = [...room.querySelectorAll<HTMLElement>('.hm-day')].filter((d) => d.getBoundingClientRect().top <= line);
      onDay(!from && top < 200 ? undefined : heads.at(-1)?.dataset.day);
    };
    look();
    room.addEventListener('scroll', look, { passive: true });
    return () => { room.removeEventListener('scroll', look); leave(whose.of, { from, days: shown.current, many: many.current, top, post }); };
  }, []);

  // A day that has no posts at all still counts: the next one is asked for at once.
  useEffect(() => { if (days > all.length && all.length) setDays(all.length); }, [days, all.length]);
  if (!all.length) return <p className="hm-first">{whose.none}</p>;
  return (
    <div className="hm-feed" data-help="What the crew made and said">
      {from && <p className="hm-from">You read from an earlier day. <Link to={whose.at()}>Back to the newest</Link></p>}
      {all.slice(0, days).map((day, i) => (
        <DayOfFeed key={day} of={whose.of} day={day} threads={byDays.get(day)} posted={posted} line={lines.find((l) => l.day === day)} many={many.current[day]}
          onMany={(n) => { many.current[day] = n; }} onEnd={() => { if (i === days - 1 && days < all.length) setDays(days + 1); }} />
      ))}
    </div>
  );
}
