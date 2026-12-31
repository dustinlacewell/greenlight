/** The days beside the feed: "Now" on top, then each day with how much happened. A press goes to that day in the feed. */
import type { DayLine } from '../../shared/history.ts';
import { dayName, muchIn, nearName } from '../history/words.ts';
import { go } from '../route.ts';

const Row = ({ to, day, name, small, on, onPress }: { to: string; day?: string; name: string; small?: string; on: boolean; onPress: (day?: string) => void }) => (
  <li>
    <a href={to} aria-current={on ? 'true' : undefined} className={on ? 'on' : ''} onClick={(e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      onPress(day);
    }}><b>{name}</b>{small && <small>{small}</small>}</a>
  </li>
);

/** `on`: the day that stands before their eyes; none at the very top. `onDay`: says whether the day is here already. */
export function DaysAside({ at, days, on, onDay }: { /** the address of the feed, and from a day on */ at: (day?: string) => string; days: DayLine[]; on?: string; onDay: (day?: string) => boolean }) {
  // Where one reads is no step to go back to.
  const press = (day?: string) => { if (!onDay(day)) go(at(day), true); };
  return (
    <nav className="hm-days" aria-label="The days" data-help="Jump to a day">
      <h2>Days</h2>
      <ol>
        <Row to={at()} name="Now" on={!on} onPress={press} />
        {days.map((d) => <Row key={d.day} to={at(d.day)} day={d.day} name={nearName(d.day) ?? dayName(d.day)} small={muchIn(d)} on={d.day === on} onPress={press} />)}
      </ol>
    </nav>
  );
}
