/** A day: the days at the left, the day beside them, and beside that what lies behind a row. On a phone each is a screen of its own. */
import { useEffect, useRef } from 'react';
import { dayOf } from '../../shared/history.ts';
import { PlaceTabs } from '../ui/PlaceTabs.tsx';
import { Link } from '../ui/Link.tsx';
import { Icon } from '../deck/icons.tsx';
import { Waits } from '../now/Waits.tsx';
import { go, type Route } from '../route.ts';
import { usePhone } from '../ui/useNarrow.ts';
import { homeFrom } from '../home/address.ts';
import { DAYS, historyAt, readAt, tabOf, type At } from './address.ts';
import { Behind } from './Behind.tsx';
import { Choices } from './Choices.tsx';
import { DaysList } from './DaysList.tsx';
import { Feed } from './Feed.tsx';
import { Media } from './Media.tsx';
import { Times } from './Times.tsx';
import { timesOf } from './times.ts';
import { Stories } from './stories/Stories.tsx';
import { useDay, useDayMedia, useDays, useStories } from './useHistory.ts';
import { chosen, dayName, nearName } from './words.ts';
import '../styles/history.css';

/** Esc closes what is open, then leaves the day on a phone. */
function useEscape(at: At, phone: boolean) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.lightbox, .help') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      const to = at.row ? historyAt({ ...at, row: undefined, message: undefined }) : at.story ? historyAt({ day: at.day }) : phone && at.day ? DAYS : undefined;
      if (!to) return;
      e.stopImmediatePropagation();
      go(to);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  });
}

const HELP = 'One day. First its shots, each as its story; Hour by hour has all that happened in its order, and Media every picture, film and sound.';

function DayPart({ day, at }: { day: string; at: At }) {
  const tab = tabOf(at);
  const [stories, feed, media] = [useStories(tab === 'day' ? day : undefined), useDay(tab === 'hours' ? day : undefined), useDayMedia(tab === 'media' ? day : undefined)];
  const { got, lost, none } = { day: stories, hours: feed, media }[tab];
  const room = useRef<HTMLDivElement>(null);
  const rows = tab === 'hours' && feed.got && day !== dayOf(Date.now()) ? chosen(feed.got.rows, at.shot, at.dept) : [];
  const near = nearName(day);
  const [base, choice] = [{ day }, { day, shot: at.shot, dept: at.dept }];
  const pages = [{ id: 'day', to: historyAt(base), name: 'The day' }, { id: 'hours', to: historyAt({ ...choice, hours: true }), name: 'Hour by hour' }, { id: 'media', to: historyAt({ ...choice, media: true }), name: 'Media' }];
  const chooses = tab === 'day' ? undefined : tab === 'hours' ? feed.got : media.got;
  return (
    <section className="hy-part" aria-label={dayName(day)}>
      <header className={`hy-head${tab === 'day' ? ' is-day' : ''}`} data-help={HELP}>
        <Link to={DAYS} className="hy-back" aria-label="All days"><Icon name="next" size={20} /></Link>
        <h1>{near ? <>{near}<small>{dayName(day)}</small></> : dayName(day)}</h1>
        <PlaceTabs pages={pages} on={tab} />
        {tab !== 'day' && <Choices at={at} places={chooses?.places ?? []} depts={chooses?.depts ?? []} />}
        {rows.length > 0 && <Times room={room} times={timesOf(rows)} />}
      </header>
      {none ? <p className="hy-none">There is no such day.</p>
        : !got ? <div className="hy-room"><Waits lost={lost} /></div>
          : tab === 'day' ? <Stories key={`${day} ${at.story ?? ''}`} day={stories.got!} at={at} />
            : tab === 'media' ? <Media key={day} day={media.got!} at={at} /> : <Feed key={day} day={feed.got!} at={at} room={room} />}
    </section>
  );
}

export function HistoryPage({ route }: { route: Route }) {
  const phone = usePhone();
  const { got, lost } = useDays();
  const asked = readAt(route);
  // At the desk the newest day stands beside the days at once.
  const day = asked.day ?? (phone ? undefined : got?.days[0]?.day);
  const at = { ...asked, day };
  useEscape(at, phone);
  return (
    <main className={`history${at.row ? ' has-open' : ''}`}>
      {(!phone || !day) && (
        <nav className="hy-list" aria-label="The days" data-help="The days of the production, the newest on top.">
          <h1>Days</h1>
          {got ? got.days.length ? <DaysList days={got.days} on={phone ? undefined : day} to={phone ? homeFrom : undefined} /> : <p className="hy-none">Nothing has happened yet.</p> : <Waits lost={lost} />}
        </nav>
      )}
      {day && <DayPart key={day} day={day} at={at} />}
      {day && at.row && <Behind day={day} at={{ ...at, row: at.row }} />}
    </main>
  );
}
