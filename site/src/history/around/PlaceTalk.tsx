/** The talks about a shot or a scene, listed by day; the newest stands open, and a press opens another in its place. */
import { useState } from 'react';
import { day, hour } from '../../ui/format.ts';
import { Talk } from '../Talk.tsx';
import { useBehind } from '../useHistory.ts';
import { usePlaceTalks } from './useAround.ts';
import '../../styles/history.css';
import '../../styles/around.css';

function Open({ row, at }: { row: { day: string; row: string }; at: string }) {
  const { got } = useBehind(row.day, row.row);
  if (!got) return <p className="hy-none">Reading…</p>;
  // An order that went to several has its talks on the page of its day.
  return got.messages ? <Talk messages={got.messages} order={at === 'order'} look={{ opens: true, width: 640 }} />
    : <ul className="tk-talks">{got.talks?.map((t) => <li key={t.key}><b>{t.title}</b>{t.came && <span>{t.came}</span>}</li>)}</ul>;
}

export function PlaceTalk({ id }: { id: string }) {
  const { got, lost } = usePlaceTalks(id);
  const [picked, setPicked] = useState<string>();
  if (!got) return <p className="hy-none">{lost ? 'The talk can’t be read just now.' : 'Reading…'}</p>;
  if (!got.talks.length) return <p className="hy-none">No talk about this yet.</p>;
  const name = (t: { day: string; row: string }) => `${t.day} ${t.row}`;
  const open = picked ?? name(got.talks[0]);
  let last = '';
  return (
    <ol className="tk-places">
      {got.talks.map((t) => {
        const head = t.day !== last;
        last = t.day;
        const on = open === name(t);
        return (
          <li key={name(t)}>
            {head && <h3 className="tk-title">{day(t.ts)}</h3>}
            <button type="button" className="tk-row" aria-expanded={on} onClick={() => setPicked(on ? '' : name(t))}>
              <time>{hour(t.ts)}</time><span><b>{t.who}</b>{t.words}</span>
            </button>
            {on && <div className="tk-open"><Open row={t} at={t.row.startsWith('order') ? 'order' : 'room'} /></div>}
          </li>
        );
      })}
    </ol>
  );
}
