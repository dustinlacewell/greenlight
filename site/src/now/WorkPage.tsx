/** The page of one effort. At the desk all of them stand beside it, also the paused ones; on a phone it is alone. */
import type { Route } from '../route.ts';
import { usePhone } from '../ui/useNarrow.ts';
import { EffortList } from './EffortList.tsx';
import { EffortPage } from './EffortPage.tsx';
import { NotThere } from './NotThere.tsx';
import { useEfforts } from './useEfforts.ts';
import '../styles/now.css';

export function WorkPage({ route }: { route: Route }) {
  const { efforts, lost } = useEfforts();
  const phone = usePhone();
  if (!efforts) return <div className="now-page"><Coming lost={lost} /></div>;
  const chosen = efforts.find((e) => e.id === route.id);
  const page = chosen ? <EffortPage key={chosen.id} row={chosen} tab={route.part} read={route.query.get('read') ?? undefined} /> : <NotThere />;
  if (phone) return page;
  return (
    <div className="now-page">
      <EffortList efforts={efforts} chosen={chosen?.id} />
      {page}
    </div>
  );
}

/** The shapes of the rows, until they are here. */
const Coming = ({ lost }: { lost: boolean }) => (
  <div className="now-coming" aria-busy="true">
    {lost ? <p>The server does not answer. This page tries again by itself.</p> : Array.from({ length: 6 }, (_, i) => <i key={i} />)}
  </div>
);
