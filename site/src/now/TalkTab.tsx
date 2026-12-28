/** The conversations about an effort: who, when and about what. One opens in the same place and reads like a chat. */
import type { TalkLine, TalkTurn } from '../../shared/effort.ts';
import { Conversation } from '../desk/studio/Conversation.tsx';
import { hours, when } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { useAsked } from '../ui/useAsked.ts';
import { effortAt } from './address.ts';
import type { TabProps } from './EffortPage.tsx';
import { Waits } from './Waits.tsx';
import { messages } from './words.ts';

const whoOf = (t: TalkLine) => (t.among ? 'Makers with each other' : 'Director and maker');

function Read({ row, talk, path }: { row: TabProps['row']; talk?: TalkLine; path: string }) {
  const { got, lost, none } = useAsked<{ turns: TalkTurn[] }>(`/api/effort-talk?path=${encodeURIComponent(path)}`, { every: 10_000 });
  return (
    <article className="talk-read">
      <Link className="talk-back" to={effortAt(row.id, 'talk')}>‹ All talks about this</Link>
      {talk && <header><h2>{hours(talk.title)}</h2><p>{whoOf(talk)} · {when(talk.start)}{talk.last - talk.start > 60_000 && ` to ${when(talk.last)}`}</p></header>}
      {none ? <p className="nothing-yet">This talk is no longer on file.</p> : got ? <Conversation turns={got.turns} /> : <Waits lost={lost} />}
    </article>
  );
}

export function TalkTab({ row, read }: TabProps) {
  const { got, lost } = useAsked<{ talks: TalkLine[] }>(`/api/effort/${encodeURIComponent(row.id)}/talk`, { every: 10_000 });
  if (read) return <Read key={read} row={row} path={read} talk={got?.talks.find((t) => t.path === read)} />;
  if (!got) return <Waits lost={lost} />;
  if (!got.talks.length) return <p className="nothing-yet">Nobody has talked about this yet.</p>;
  return (
    <ul className="effort-talks">
      {got.talks.map((t) => (
        <li key={t.path}>
          <Link to={effortAt(row.id, 'talk', t.path)}>
            <b>{hours(t.title)}</b><time>{when(t.last)}</time>
            {t.came && <span>{hours(t.came)}</span>}
            <small>{whoOf(t)} · {messages(t.turns)}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
