/** What you said: each thing they said and what came of it, and the form to say something new. */
import { useState } from 'react';
import { lastWord } from '../../deck/last.ts';
import { answerKey } from '../../film/came.ts';
import type { ViewProps } from '../../film/FilmView.tsx';
import { isUnseen } from '../../seen.ts';
import { useNow } from '../../ui/useNow.ts';
import { usePhone } from '../../ui/useNarrow.ts';
import { Panel } from '../../ui/Panel.tsx';
import { PairRow } from './PairRow.tsx';
import { byDay, pairsOf, type Pair } from './pairs.ts';
import { WithForm } from './WithForm.tsx';

type Filter = 'all' | 'open' | 'new';
const FILTERS: [Filter, string, string][] = [['all', 'All', 'Everything you said'], ['open', 'Open', 'Not answered yet'], ['new', 'New answers', 'Answers you have not seen']];
const EMPTY: Record<Filter, string> = { all: 'You have said nothing yet.', open: 'Everything is answered.', new: 'No new answers.' };
const MANY = 40;

export function SaidPage({ film, index, route }: Omit<ViewProps, 'seen'>) {
  const now = useNow();
  const phone = usePhone();
  const [filter, setFilter] = useState<Filter>('all');
  const [many, setMany] = useState(MANY);
  const all = pairsOf(index.talk('film'));
  const isNew = (p: Pair) => !!p.e.came && isUnseen(answerKey(p.e), p.e.came.ts);
  // Held as the page was opened: an answer does not leave the list under their eyes because it has now been seen.
  const [fresh] = useState(() => new Set(all.filter(isNew).map((p) => p.e.id)));
  const rows = filter === 'all' ? all : all.filter((p) => (filter === 'open' ? p.open : fresh.has(p.e.id) || isNew(p)));
  const last = lastWord(film.entries);
  const count = { all: all.length, open: all.filter((p) => p.open).length, new: all.filter((p) => fresh.has(p.e.id) || isNew(p)).length };
  const filters = (
    <div className="filters" role="group" aria-label="Show">
      {FILTERS.map(([id, name, title]) => (
        <button key={id} title={title} aria-pressed={filter === id} className={filter === id ? 'on' : ''} onClick={() => { setFilter(id); setMany(MANY); }}>
          {name}<span>{count[id]}</span>
        </button>
      ))}
    </div>
  );
  const list = (
    <>
      <div className="pair-heads" aria-hidden="true"><span>You said</span><span>What came of it</span></div>
      {byDay(rows.slice(0, many), now).map((d) => (
        <section key={d.day}>
          <h3 className="day">{d.day}</h3>
          {d.pairs.map((p) => <PairRow key={p.e.id} pair={p} film={film} index={index} newest={!!last?.again && p.e.again?.said === last.again.said && p.e.ts === last.ts} />)}
        </section>
      ))}
      {rows.length === 0 && <p className="nothing-yet">{EMPTY[filter]}</p>}
      {rows.length > many && <button className="more wide" onClick={() => setMany(many + MANY)}>Older</button>}
    </>
  );
  return (
    <WithForm film={film} index={index} route={route} at="/words" name="Say something" help="Say something new. A picture or a link may come with it." first="words">
      {phone ? <>{filters}<div className="said-came" key={filter}>{list}</div></> : (
        <Panel main icon="words" name="What you said, and what came of it" className="said-came" actions={filters}
          help="Each thing you said, and beside it what the crew did with it.">{list}</Panel>
      )}
    </WithForm>
  );
}
