/** What was said beneath a post, in its order: an answer set in behind what it answers, older ones folded, the newest in sight. */
import { useState, type ReactNode } from 'react';
import { saidIn, type Said, type Thread } from '../../shared/threads.ts';
import { kept } from '../deck/kept.ts';
import { countOf } from '../ui/format.ts';
import { AnswerBox, draftOf } from './AnswerBox.tsx';
import { OneSaid } from './OneSaid.tsx';

/** What is being answered in a thread; a reply that was begun and not sent stands open again. */
export const useAnswering = (thread: Thread) => useState<Said | undefined>(() => saidIn(thread).find((s) => kept(draftOf(thread, s), '')));

/** The field, under what it answers. */
export const FieldUnder = ({ said, to, thread, onClose }: { said: Said; to?: Said; thread: Thread; onClose: () => void }): ReactNode =>
  to?.id === said.id && <AnswerBox thread={thread} to={said} onClose={onClose} />;

interface Props {
  thread: Thread;
  /** what is being answered now */
  to?: Said;
  onTo: (said?: Said) => void;
  /** the very comment they came for */
  landed?: string;
  onSecond?: (second?: number) => void;
  /** more than these are folded */
  few?: number;
  /** nothing can be answered here */
  fixed?: boolean;
}

export function Comments({ thread, to, onTo, landed, onSecond, few = 4, fixed }: Props) {
  const { rest } = thread;
  // One folded comment would take as much room as the line that unfolds it.
  const [all, setAll] = useState(rest.length <= few + 1 || rest.some((s) => s.id === landed));
  if (!rest.length) return null;
  return (
    <div className="th-rest">
      {!all && <button type="button" className="th-older" onClick={() => setAll(true)}>{countOf(rest.length - few, 'earlier comment')}</button>}
      {(all ? rest : rest.slice(-few)).map((s) => (
        <div key={s.id}>
          <OneSaid said={s} did={s.showing ? 'showed it to you' : undefined} deep={!!s.to} landed={s.id === landed} onSecond={onSecond} onReply={fixed ? undefined : () => onTo(s)} />
          <FieldUnder said={s} to={to} thread={thread} onClose={() => onTo(undefined)} />
        </div>
      ))}
    </div>
  );
}
