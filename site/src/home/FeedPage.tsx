/**
 * A page with a feed. Its regions at the desk: in the middle the feed; at the right who is at work, and beneath it the
 * days, which stay in sight while the feed goes by. Where there is no room for that it is one column: who is at work, the feed.
 */
import { useState, type ReactNode } from 'react';
import type { DayLine } from '../../shared/history.ts';
import { DaysAside } from './DaysAside.tsx';
import { Feed } from './Feed.tsx';
import type { FeedOf } from './whose.ts';
import '../styles/home.css';

interface Props {
  whose: FeedOf;
  /** the day it begins at; none: the newest */
  from?: string;
  /** nothing yet: the feed waits for them */
  lines?: DayLine[];
  lost: boolean;
  /** there is room for the column at the right */
  wide: boolean;
  /** what stands over it */
  head?: ReactNode;
  working: ReactNode;
  /** in the column at the right, between who is at work and the days */
  beside?: ReactNode;
  /** in one column, between who is at work and the feed */
  between?: ReactNode;
}

const NONE: DayLine[] = [];

export function FeedPage({ whose, from, lines, lost, wide, head, working, beside, between }: Props) {
  /** what scrolls: the feed is made once it stands */
  const [room, setRoom] = useState<HTMLElement | null>(null);
  const [day, setDay] = useState<string>();
  /** Scrolls to a day that stands in the feed; a day further down is asked for by its address. */
  const toDay = (next?: string): boolean => {
    const target = next ? room?.querySelector(`.hm-day[data-day="${next}"]`) : from ? undefined : room?.firstElementChild;
    target?.scrollIntoView({ block: 'start' });
    return !!target;
  };
  return (
    <div className={wide ? 'home' : 'home one'} ref={setRoom}>
      <div className="hm-main">
        {head}
        {!wide && <>{working}{between}</>}
        {lost && <p className="hm-lost">The server does not answer. This page tries again by itself.</p>}
        {room && (lines || lost) && <Feed key={from ?? ''} whose={whose} from={from} lines={lines ?? NONE} room={room} onDay={setDay} />}
      </div>
      {wide && <aside className="hm-aside">{working}{beside}{!!lines?.length && <DaysAside at={whose.at} days={lines} on={day} onDay={toDay} />}</aside>}
    </div>
  );
}
