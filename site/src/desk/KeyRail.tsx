/**
 * The side menu as one bank of keys: the place they are at stays down. Its regions, from the top: the name of the site;
 * the places, each with what waits there; at the foot what went wrong, the week and the five hours of the plan (the page of the director shows them itself), the bell
 * and "?".
 */
import type { State } from '../../shared/types.ts';
import { PaceLamps } from '../allowance/PaceLamps.tsx';
import { Bell } from '../bell/Bell.tsx';
import { Badge } from '../console/Badge.tsx';
import { Key, KeyLink } from '../console/Key.tsx';
import { HOME } from '../home/address.ts';
import { production, SITE } from '../production.ts';
import { Link } from '../ui/Link.tsx';
import { unreadWords } from '../ui/words.ts';
import { PLACES, type Place } from './places.ts';
import { useCounts } from './useCounts.ts';
import '../styles/key-rail.css';

interface Props { film: State; place?: Place; lost: boolean; onHelp: () => void; onHome: () => void }

export function KeyRail({ film, place, lost, onHelp, onHome }: Props) {
  const counts = useCounts();
  return (
    <header className="key-rail">
      <Link to={HOME} className="brand" title={production.name || SITE} onClick={onHome}><b>{SITE}</b></Link>
      <nav className="bank is-column roll" aria-label="The places">
        {PLACES.map((p, i) => (
          <KeyLink key={p.id} to={p.to} title={`${p.name}: ${p.title} (Shift+${i + 1})`} aria-label={p.name} aria-current={p.id === place ? 'page' : undefined}
            on={p.id === place} sign={p.icon} signSize={18} className="is-tall" onClick={p.id === 'home' ? onHome : undefined}>
            {p.short ?? p.name}{p.counts && !!counts[p.id] && <Badge count={counts[p.id]!} title="wait for you" />}
          </KeyLink>
        ))}
      </nav>
      <footer>
        {lost && <p className="hot">No line. Trying again.</p>}
        {film.unread.length > 0 && <p title={film.unread.join('\n')}>{unreadWords(film.unread)}</p>}
        {place !== 'director' && <PaceLamps />}
        <div className="bank is-column"><Bell keys /><Key title="What is where (?)" aria-label="What is where" onClick={onHelp}>?</Key></div>
      </footer>
    </header>
  );
}
