/**
 * The side menu, flat: the place they are at is lighter. Its regions, from the top: the name of the site;
 * the places, each with what waits there; at the foot what went wrong, the week and the five hours of the plan (the page of the director shows them itself), the bell
 * and "?".
 */
import type { State } from '../../shared/types.ts';
import { PaceLamps } from '../allowance/PaceLamps.tsx';
import { Bell } from '../bell/Bell.tsx';
import { Badge } from '../console/Badge.tsx';
import { Act } from '../console/Act.tsx';
import { PlaceLink } from '../console/PlaceLink.tsx';
import { HOME } from '../home/address.ts';
import { production, SITE } from '../production.ts';
import { Link } from '../ui/Link.tsx';
import { unreadWords } from '../ui/words.ts';
import { GearKey } from './GearKey.tsx';
import { PLACES, type Place } from './places.ts';
import { useCounts } from './useCounts.ts';
import '../styles/rail.css';

interface Props { film: State; place?: Place; lost: boolean; onHelp: () => void }

/** Pressed on Home itself, Home goes to its top. */
const toTop = () => document.querySelector('.home')?.scrollTo({ top: 0 });

export function Rail({ film, place, lost, onHelp }: Props) {
  const counts = useCounts();
  return (
    <header className="place-rail">
      <Link to={HOME} className="brand" title={production.name || SITE} onClick={toTop}><b>{SITE}</b></Link>
      <nav className="place-links roll" aria-label="The places">
        {PLACES.map((p, i) => (
          <PlaceLink key={p.id} to={p.to} title={`${p.title}\nShift+${i + 1}`} aria-label={p.name} at={p.id === place} sign={p.icon} name={p.short ?? p.name}
            waits={p.counts && !!counts[p.id] && <Badge count={counts[p.id]!} title="wait for you" />} onClick={p.id === 'home' ? toTop : undefined} />
        ))}
      </nav>
      <footer>
        {lost && <p className="hot">No line. Trying again.</p>}
        {film.unread.length > 0 && <p title={film.unread.join('\n')}>{unreadWords(film.unread)}</p>}
        {place !== 'director' && <PaceLamps />}
        <div className="rail-acts"><GearKey /><Bell keys /><Act title="What is where (?)" aria-label="What is where" onClick={onHelp}>?</Act></div>
      </footer>
    </header>
  );
}
