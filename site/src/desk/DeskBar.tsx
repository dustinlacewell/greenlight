/** The top bar: the site's and the production's name, the places with what each counts, the bell and "?". */
import type { State } from '../../shared/types.ts';
import { production, SITE } from '../production.ts';
import { Bell } from '../bell/Bell.tsx';
import { Icon } from '../deck/icons.tsx';
import { Link } from '../ui/Link.tsx';
import { unreadWords } from '../ui/words.ts';
import { PLACES, type Place } from './places.ts';
import { useCounts } from './useCounts.ts';

interface Props { film: State; /** none on a page that belongs to no place */ place?: Place; lost: boolean; onHelp: () => void }

export function DeskBar({ film, place, lost, onHelp }: Props) {
  const counts = useCounts();
  return (
    <header className="desk-bar">
      <Link to="/" className="brand">{SITE}{production.name && <small>{production.name}</small>}</Link>
      <nav className="places">
        {PLACES.map((p, i) => (
          <Link key={p.id} to={p.to} title={`${p.title} (Shift+${i + 1})`} className={p.id === place ? 'on' : ''} aria-current={p.id === place ? 'page' : undefined}>
            <Icon name={p.icon} size={18} />
            <span>{p.name}</span>
            {p.badge && !!counts[p.id] && <i className={p.badge} title={p.badge === 'needs' ? 'wait for you' : 'new answers'}>{counts[p.id]}</i>}
          </Link>
        ))}
      </nav>
      <div className="bar-right">
        {lost && <span className="hot">No line. Trying again.</span>}
        {film.unread.length > 0 && <span className="unread" title={film.unread.join('\n')}>{unreadWords(film.unread)}</span>}
        <Bell />
        <button className="help-button" title="What is where (?)" aria-label="What is where" onClick={onHelp}>?</button>
      </div>
    </header>
  );
}
