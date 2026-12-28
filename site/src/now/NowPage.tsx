/** Now: every effort, also the paused ones. At the desk one stands open beside the list; on a phone it is a page of its own. */
import { firstOf } from './words.ts';
import type { Route } from '../route.ts';
import { usePhone } from '../ui/useNarrow.ts';
import { EffortList } from './EffortList.tsx';
import { EffortPage } from './EffortPage.tsx';
import { NotThere } from './NotThere.tsx';
import { useEfforts } from './useEfforts.ts';
import '../styles/now.css';

export function NowPage({ route }: { route: Route }) {
  const { efforts, lost } = useEfforts();
  const phone = usePhone();
  if (!efforts) return <div className="now-page"><Coming lost={lost} /></div>;
  const chosen = route.id ? efforts.find((e) => e.id === route.id) : phone ? undefined : firstOf(efforts);
  const page = chosen ? <EffortPage key={chosen.id} row={chosen} tab={route.part} read={route.query.get('read') ?? undefined} />
    : route.id ? <NotThere /> : undefined;
  if (phone) return page ?? <main className="now-list-page"><h1>Now</h1><EffortList efforts={efforts} /></main>;
  return (
    <div className="now-page">
      <EffortList efforts={efforts} chosen={chosen?.id} />
      {page ?? <p className="nothing-yet">Nothing is being worked on, and nothing is planned.</p>}
    </div>
  );
}

/** The shapes of the rows, until they are here. */
const Coming = ({ lost }: { lost: boolean }) => (
  <div className="now-coming" aria-busy="true">
    {lost ? <p>The server does not answer. This page tries again by itself.</p> : Array.from({ length: 6 }, (_, i) => <i key={i} />)}
  </div>
);
