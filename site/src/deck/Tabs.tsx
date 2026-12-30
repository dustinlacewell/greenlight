/** The places at the foot of the phone: the same table as the desk's bar. */
import { OF_KEYS, PLACES, type Place } from '../desk/places.ts';
import { useCounts, type Counts } from '../desk/useCounts.ts';
import { Link } from '../ui/Link.tsx';
import { Icon } from './icons.tsx';
import { KeyTabs } from './KeyTabs.tsx';
import '../styles/tabbar.css';

/** `counts`: absent while the film has not come yet. */
export function TabBar({ on, counts = {} }: { on?: Place; counts?: Counts }) {
  return (
    <nav className="tabbar" aria-label="The places">
      {PLACES.map((p) => (
        <Link key={p.id} to={p.to} className={on === p.id ? 'on' : ''} aria-current={on === p.id ? 'page' : undefined}>
          <span className="tab-sign">
            <Icon name={p.icon} />
            {p.counts && !!counts[p.id] && <em className="needs">{counts[p.id]}</em>}
          </span>
          <span>{p.short ?? p.name}</span>
        </Link>
      ))}
    </nav>
  );
}

export const Tabs = ({ on }: { on?: Place }) => (OF_KEYS ? <KeyTabs on={on} /> : <PlainTabs on={on} />);
const PlainTabs = ({ on }: { on?: Place }) => <TabBar on={on} counts={useCounts()} />;
