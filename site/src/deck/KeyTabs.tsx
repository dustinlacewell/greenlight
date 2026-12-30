/** The places at the foot of the phone as flat words and signs: the same table as the menu of the desk. */
import { Badge } from '../console/Badge.tsx';
import { PlaceLink } from '../console/PlaceLink.tsx';
import { PLACES, type Place } from '../desk/places.ts';
import { useCounts } from '../desk/useCounts.ts';
import '../styles/key-rail.css';

export function KeyTabs({ on }: { on?: Place }) {
  const counts = useCounts();
  return (
    <nav className="key-tabs bank is-even" aria-label="The places">
      {PLACES.map((p) => (
        <PlaceLink key={p.id} to={p.to} at={on === p.id} aria-label={p.name} sign={p.icon} name={p.short ?? p.name} waits={p.counts && !!counts[p.id] && <Badge count={counts[p.id]!} title="wait for you" />} />
      ))}
    </nav>
  );
}
