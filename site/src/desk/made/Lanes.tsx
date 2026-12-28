/** A work made in parts: each maker's line by the clock, pictures and objections in turn, and what was shown of it. */
import type { MadeItem, MadeLane, MadeWork } from '../../../server/model/made-types.ts';
import { Icon } from '../../deck/icons.tsx';
import { hours } from '../../ui/format.ts';
import { Cause, Head } from './Cause.tsx';
import { draftName, type OpenSource } from './openSource.ts';
import { Pic } from './Pic.tsx';

const IN_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const inWords = (n: number): string => IN_WORDS[n] ?? String(n);

interface Props { work: MadeWork; pick?: string; onPick: (id: string) => void; onOpen: OpenSource }

function Item({ item, work, onOpen, onPick }: { item: MadeItem; work: string; onOpen: OpenSource; onPick: () => void }) {
  if (item.kind === 'said') {
    return (
      <button className="made-said" title={`${item.words}\n\nRead the talk`} onClick={() => onOpen({ talk: item.talk.path, hour: item.talk.hour })}>
        <span>{item.words}</span><time>{hours(item.hour)}</time>
      </button>
    );
  }
  return (
    <button className="made-drafted" title="Look at it" onClick={() => { onPick(); onOpen({ file: item.pics[0], name: draftName(work, item.hour) }); }}>
      <span className="made-still"><Pic pic={item.pics[0]} wide={780} /></span><time>{hours(item.hour)}</time>
    </button>
  );
}

const Lane = ({ lane, on, onPick, onOpen }: { lane: MadeLane; on: boolean; onPick: () => void; onOpen: OpenSource }) => (
  <section className={on ? 'on' : ''}>
    <h4><button title="Show this line of work below" aria-pressed={on} onClick={onPick}>{lane.name}</button></h4>
    <div className="made-items">
      {lane.items.length ? lane.items.map((item, i) => <Item key={i} item={item} work={lane.name} onOpen={onOpen} onPick={onPick} />)
        : <p className="nothing-yet">No picture yet.</p>}
    </div>
  </section>
);

export function Lanes({ work, pick, onPick, onOpen }: Props) {
  const { lanes, films, choice, until } = work;
  if (!lanes) return null;
  const many = lanes.lanes.length;
  return (
    <div className={`made-lanes${films ? '' : ' no-films'}`}>
      <Head hour={work.cause?.hour} name={work.cause ? (work.cause.who === 'you' ? 'You' : 'The crew') : undefined} />
      <Head hour={lanes.hour} name={many > 1 ? `${inWords(many)} makers, one picture` : 'One maker'} />
      {films ? (choice ? <Head hour={choice.hour} name="You" under={choice.words} title={choice.words} />
        : <Head name="Shown to you" />) : <Head hour={until} name={until ? 'Comes to you' : undefined} />}
      <Cause cause={work.cause} onOpen={onOpen} />
      <div className="made-lane-list">
        {lanes.lanes.map((l) => (
          <Lane key={l.id} lane={l} on={pick === l.id} onPick={() => onPick(l.id)} onOpen={onOpen} />
        ))}
      </div>
      {films && (
        <div className="made-films">
          {films.map((f) => (
            <button key={f.n} className={f.kept === false ? 'is-out' : f.kept ? 'is-kept' : ''} title={`Option ${f.n}: ${f.name}`}
              onClick={() => onOpen({ file: f.pic, name: `Option ${f.n}: ${f.name}` })}>
              <span className="made-still"><Pic pic={f.pic} wide={780} /><b>{f.name}</b></span>
              {f.kept !== undefined && <i aria-label={f.kept ? 'You kept it' : 'You left it'}><Icon name={f.kept ? 'check' : 'no'} size={16} /></i>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
