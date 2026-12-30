/** The places at the foot of the phone as one bank of keys: the same table as the menu of the desk. */
import { Badge } from '../console/Badge.tsx';
import { KeyLink } from '../console/Key.tsx';
import { PLACES, type Place } from '../desk/places.ts';
import { useCounts } from '../desk/useCounts.ts';
import '../styles/key-rail.css';

export function KeyTabs({ on }: { on?: Place }) {
  const counts = useCounts();
  return (
    <nav className="key-tabs bank is-even" aria-label="The places">
      {PLACES.map((p) => (
        <KeyLink key={p.id} to={p.to} on={on === p.id} aria-current={on === p.id ? 'page' : undefined} aria-label={p.name} sign={p.icon} signSize={19} className="is-tall">
          {p.short ?? p.name}{p.counts && !!counts[p.id] && <Badge count={counts[p.id]!} title="wait for you" />}
        </KeyLink>
      ))}
    </nav>
  );
}
