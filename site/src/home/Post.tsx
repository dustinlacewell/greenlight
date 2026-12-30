/**
 * One post of the feed, from the top: who and on what piece, when; the words; the picture or the film; the heart and how
 * much was said; the newest comments with their answers; at its end the field to answer.
 */
import { useState, type ReactNode } from 'react';
import { PATRON } from '../../../core/formats/feed.ts';
import type { Thread } from '../../shared/threads.ts';
import { threadAt } from '../bell/lead.ts';
import { Icon } from '../deck/icons.tsx';
import { Heart } from '../heart/Heart.tsx';
import { kindOfPath } from '../shot/kind.ts';
import { seekOn } from '../shot/on-screen.ts';
import { nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { Comments, FieldUnder, useAnswering } from '../threads/Comments.tsx';
import { didOf, nameOfWho } from '../threads/names.ts';
import { OneSaid } from '../threads/OneSaid.tsx';
import { countOf } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Screen } from './Screen.tsx';
import { FolderRound } from '../things/ToFolder.tsx';

const FEW = 2;

/** The piece it is about, the way to its page. */
function PieceName({ thread: { links: [id], file } }: { thread: Thread }): ReactNode {
  const { index } = useHere();
  if (!id) return file ? nameOfFile(file, index) : 'The film';
  return <Link to={index.href(id)}>{id === 'film' ? 'The whole film' : index.nameOf(id)}</Link>;
}

export function Post({ thread }: { thread: Thread }) {
  const { first, rest, file } = thread;
  const [to, setTo] = useAnswering(thread);
  const [from, setFrom] = useState<{ second?: number }>();
  // To a second of the film that stands here, whether it plays already or not.
  const toSecond = file && kindOfPath(file) !== 'image' ? (second?: number) => { if (second === undefined || !seekOn(file, second)) setFrom({ second }); } : undefined;
  const mine = first.who === PATRON;
  const answers = to?.id === first.id;
  return (
    <article className="hm-post" data-post={first.id}>
      <h3><PieceName thread={thread} /></h3>
      <OneSaid said={first} did={didOf(thread)} onSecond={toSecond} at={threadAt(first.id)} />
      {file && <Screen file={file} from={from} onPlay={(second) => setFrom({ second })} />}
      <div className="hm-under">
        {file && kindOfPath(file) !== 'audio' && <><Heart file={file} /><FolderRound file={file} /></>}
        <button type="button" className="hm-count" onClick={() => setTo(first)}><Icon name="words" size={18} />{rest.length ? countOf(rest.length, 'comment') : 'Comment'}</button>
      </div>
      <Comments thread={thread} to={to} onTo={setTo} onSecond={toSecond} few={FEW} />
      {answers ? <FieldUnder said={first} to={to} thread={thread} onClose={() => setTo(undefined)} />
        : <button type="button" className="hm-field" onClick={() => setTo(first)}>{mine ? 'Add to what you said' : `Write a reply to ${nameOfWho(first.who).replace(/^The/, 'the')}`}</button>}
    </article>
  );
}
