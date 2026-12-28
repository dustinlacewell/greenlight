/** Talks as a list by day, newest first, each with the plain facts of the care it got. */
import type { StudioTalk } from '../../../shared/types.ts';
import { day, hours, span } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { facts, stamp, unanswered } from './talk-facts.ts';

export function TalkRows({ talks, open, at }: { talks: StudioTalk[]; open?: string; at: (page: string) => string }) {
  if (!talks.length) return <p className="nothing-yet">No talks.</p>;
  const days = [...new Set(talks.map((t) => t.start.slice(0, 10)))];
  return days.map((d) => (
    <section key={d} className="studio-day">
      <h3>{day(stamp(`${d} 12:00`))}</h3>
      <ul className="studio-rows">
        {talks.filter((t) => t.start.startsWith(d)).map((t) => {
          const minutes = Math.round((stamp(t.last) - stamp(t.start)) / 60_000);
          return (
            <li key={t.path}>
              <Link to={at(t.path)} className={t.path === open ? 'on' : ''} aria-current={t.path === open ? 'page' : undefined}>
                <b>{t.title}</b>
                {t.snippet ? <span>{t.snippet}</span>
                  : t.came ? <span className="studio-came"><em>Came out:</em>{t.came}</span>
                    : <span className="studio-came none">{unanswered(t, Date.now())}</span>}
                <small>{hours(t.start.slice(11))} · {t.model || 'model not noted'} · {t.turns} {t.turns === 1 ? 'turn' : 'turns'}{minutes > 0 ? ` · ${span(minutes)}` : ''}</small>
                <small title={t.critics.join('\n')}>{facts(t)}</small>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
