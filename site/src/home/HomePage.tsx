/**
 * Home. Its regions at the desk: at the top the film as a row of windows; in the middle the feed; at the right who is at
 * work, and beneath it the days, which stay in sight while the feed goes by. On a narrower desk and on a phone it is one
 * column: the film, who is at work, the feed; the days are a page of their own behind the sign at the top.
 */
import { useState } from 'react';
import { DAYS } from '../history/address.ts';
import { useDays } from '../history/useHistory.ts';
import { useEfforts } from '../now/useEfforts.ts';
import type { Route } from '../route.ts';
import { Link } from '../ui/Link.tsx';
import { usePhone, useWide } from '../ui/useNarrow.ts';
import { AtWork } from './AtWork.tsx';
import { dayAsked } from './address.ts';
import { DaysAside } from './DaysAside.tsx';
import { Feed } from './Feed.tsx';
import { Windows } from './Windows.tsx';
import '../styles/home.css';

export function HomePage({ route }: { route: Route }) {
  const from = dayAsked(route);
  /** what scrolls: the feed is made once it stands */
  const [room, setRoom] = useState<HTMLElement | null>(null);
  const [day, setDay] = useState<string>();
  const { got, lost } = useDays();
  const efforts = useEfforts();
  const phone = usePhone();
  const wide = useWide() && !phone;
  const lines = got?.days ?? [];
  /** Scrolls to a day that stands in the feed; a day further down is asked for by its address. */
  const toDay = (next?: string): boolean => {
    const target = next ? room?.querySelector(`.hm-day[data-day="${next}"]`) : from ? undefined : room?.firstElementChild;
    target?.scrollIntoView({ block: 'start' });
    return !!target;
  };
  const working = efforts.efforts && <AtWork efforts={efforts.efforts} few={wide ? 5 : 2} tight={!wide} />;
  return (
    <div className="home" ref={setRoom}>
      <div className="hm-top"><Windows /></div>
      <div className="hm-main">
        {!wide && working}
        {!wide && !phone && <Link className="hm-all" to={DAYS}>All days</Link>}
        {(lost || efforts.lost) && <p className="hm-lost">The server does not answer. This page tries again by itself.</p>}
        {room && (got || lost) && <Feed key={from ?? ''} from={from} lines={lines} room={room} onDay={setDay} />}
      </div>
      {wide && <aside className="hm-aside">{working}{lines.length > 0 && <DaysAside days={lines} on={day} onDay={toDay} />}</aside>}
    </div>
  );
}
