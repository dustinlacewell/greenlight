/** The places at the foot of the phone as flat words and signs: the same table as the menu of the desk. */
import { Badge } from '../console/Badge.tsx';
import { PlaceLink } from '../console/PlaceLink.tsx';
import { PLACES, type Place } from '../desk/places.ts';
import { useCounts, type Counts } from '../desk/useCounts.ts';
import '../styles/rail.css';

/** `counts`: absent while the film has not come yet. */
export const TabBar = ({ on, counts = {} }: { on?: Place; counts?: Counts }) => (
  <nav className="foot-tabs" aria-label="The places">
    {PLACES.map((p) => <PlaceLink key={p.id} to={p.to} at={on === p.id} aria-label={p.name} sign={p.icon} name={p.short ?? p.name} waits={p.counts && !!counts[p.id] && <Badge count={counts[p.id]!} title="wait for you" />} />)}
  </nav>
);
export const Tabs = ({ on }: { on?: Place }) => <TabBar on={on} counts={useCounts()} />;
