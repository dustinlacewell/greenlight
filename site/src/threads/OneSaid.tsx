/** One comment, or the words of a post: who, when, the words, what came with them, and "Reply". */
import { useState, type ReactNode } from 'react';
import { PATRON } from '../../../core/formats/feed.ts';
import type { Said } from '../../shared/threads.ts';
import { MarkedFrame } from '../markup/Marked.tsx';
import { SentPictures } from '../pictures/SentPictures.tsx';
import { hour, length, when } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Mark } from '../ui/Mark.tsx';
import { plain } from '../ui/words.ts';
import { Face } from './Face.tsx';
import { nameOfWho } from './names.ts';
import { CameAfter, OwnWord } from './OwnWord.tsx';
import { useReading } from './reading.ts';

/** `did`: what the small line under the name says. `deep`: it answers another comment. */
interface Props { said: Said; did?: string; deep?: boolean; landed?: boolean; /** the picture or the film of a post */ children?: ReactNode; onSecond?: (second: number) => void; onReply?: () => void; /** the page of its own that its hour leads to */ at?: string; /** more letters than this are cut */ most?: number }

const LONG = 420;
const timeOf = (s: Said): string => (s.about === 'none' ? '' : s.about === 'day' ? when(s.ts, false) : Date.now() - s.ts < 86_400_000 && new Date(s.ts).getDate() === new Date().getDate() ? hour(s.ts) : when(s.ts));

export function OneSaid({ said, did, deep, landed, children, onSecond, onReply, at, most = LONG }: Props) {
  const [open, setOpen] = useState(false);
  const { fresh, ref } = useReading(said, landed);
  const words = said.who === PATRON ? said.words : plain(said.words);
  const long = words.length > most && !landed && !open;
  return (
    <article ref={ref} className={`th-said${deep ? ' deep' : ''}${landed ? ' landed' : ''}${fresh ? ' fresh' : ''}`}>
      <Face who={said.who} />
      <div>
        <header><b>{nameOfWho(said.who)}</b>{said.grade && <Mark grade={said.grade} />}{at && timeOf(said) ? <Link to={at}><time>{timeOf(said)}</time></Link> : <time>{timeOf(said)}</time>}</header>
        {did && <p className="th-did">{did}</p>}
        {said.head && <p className="th-did">{said.head}</p>}
        {(words || said.second !== undefined) && (
          <p className="th-words">
            {said.second !== undefined && !said.marked && <button type="button" className="th-second" title="Go to this second" disabled={!onSecond} onClick={() => onSecond?.(said.second!)}>{length(Math.floor(said.second))}</button>}
            {long ? `${words.slice(0, most).replace(/\s\S*$/, '')}… ` : words}
            {long && <button type="button" className="th-more" onClick={() => setOpen(true)}>See more</button>}
          </p>
        )}
        {said.marked && <MarkedFrame e={{ note: { done: false, marked: said.marked, second: said.second } }} />}
        {children}
        <SentPictures of={said.pictures} />
        {said.took && <p className="th-took">{said.took.map(nameOfWho).join(', ')}: this changed my work.</p>}
        {said.entry && (said.who === PATRON ? <OwnWord e={said.entry} /> : <CameAfter e={said.entry} />)}
        {onReply && <button type="button" className="th-reply" onClick={onReply}>Reply</button>}
      </div>
    </article>
  );
}
