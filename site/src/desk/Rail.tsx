/**
 * The rail at the left of the desk. Its regions, from the top: the name of the site and of the production; the places,
 * each with what it counts; at the foot the bell and "?". On Home the names stand beside the signs, elsewhere under them.
 */
import type { State } from '../../shared/types.ts';
import { production, SITE } from '../production.ts';
import { Bell } from '../bell/Bell.tsx';
import { Icon } from '../deck/icons.tsx';
import { HOME } from '../home/address.ts';
import { Link } from '../ui/Link.tsx';
import { unreadWords } from '../ui/words.ts';
import { PLACES, type Place } from './places.ts';
import { useCounts } from './useCounts.ts';
import '../styles/rail.css';

interface Props { film: State; /** none on a page that belongs to no place */ place?: Place; lost: boolean; onHelp: () => void }

/** Pressed on Home itself, Home goes to its top. */
const toTop = () => document.querySelector('.home')?.scrollTo({ top: 0 });

export function Rail({ film, place, lost, onHelp }: Props) {
  const counts = useCounts();
  return (
    <header className="desk-rail">
      <Link to={HOME} className="brand" title={production.name || SITE} onClick={toTop}><b>{SITE}</b>{production.name && <small>{production.name}</small>}</Link>
      <nav className="places" aria-label="The places">
        {PLACES.map((p, i) => (
          <Link key={p.id} to={p.to} title={`${p.title} (Shift+${i + 1})`} className={p.id === place ? 'on' : ''} aria-current={p.id === place ? 'page' : undefined} onClick={p.id === 'home' ? toTop : undefined}>
            <Icon name={p.icon} size={22} />
            <span>{p.name}</span>
            {p.badge && !!counts[p.id] && <i className={p.badge} title={p.badge === 'needs' ? 'wait for you' : 'new answers'}>{counts[p.id]}</i>}
          </Link>
        ))}
      </nav>
      <footer>
        {lost && <p className="hot">No line. Trying again.</p>}
        {film.unread.length > 0 && <p className="unread" title={film.unread.join('\n')}>{unreadWords(film.unread)}</p>}
        <Bell />
        <button className="help-button" title="What is where (?)" aria-label="What is where" onClick={onHelp}>?</button>
      </footer>
    </header>
  );
}
