/** The head of an opened talk: how it ended, and the facts of the care it got. */
import type { StudioTalk } from '../../../shared/types.ts';
import { when } from '../../ui/format.ts';
import { facts, stamp, unanswered } from './talk-facts.ts';

export function Outcome({ talk }: { talk: StudioTalk }) {
  return (
    <div className="studio-outcome">
      {talk.came ? <p><em>Came out:</em>{talk.came}</p> : <p>{unanswered(talk, Date.now())}</p>}
      <p>{when(stamp(talk.start))} · {talk.model || 'model not noted'} · {talk.turns} {talk.turns === 1 ? 'turn' : 'turns'} · {facts(talk)}</p>
      {talk.critics.length > 0 && <p><em>Critics:</em>{talk.critics.join(' · ')}</p>}
    </div>
  );
}
