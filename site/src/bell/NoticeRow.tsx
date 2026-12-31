/** One row: its small picture with the face of who did it, what they did on what and the first words, and how long ago. */
import { PATRON } from '../../../core/formats/feed.ts';
import type { Notice } from '../../shared/notices.ts';
import { isLong } from '../../shared/short.ts';
import { saidIn } from '../../shared/threads.ts';
import { Icon } from '../deck/icons.tsx';
import { Face } from '../threads/Face.tsx';
import { cardWith, nameless, nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { shortClass, ShortWords } from '../short/ShortWords.tsx';
import { useLine, useSeen } from '../short/useShort.ts';
import { threadsIn } from '../threads/useThreads.ts';
import { useCards, useToCard } from '../things/waits.ts';
import { ago } from '../ui/ago.ts';
import { Thumb } from '../ui/Thumb.tsx';
import { plain } from '../ui/words.ts';
import { go } from '../route.ts';
import { broughtBy } from './answer-file.ts';
import { leadOf } from './lead.ts';
import { read } from './useNotices.ts';
import { deed, names } from './words.ts';

export function NoticeRow({ of: n, on, onGo }: { of: Notice; on?: boolean; onGo?: () => void }) {
  const { index, film: state } = useHere();
  const cards = useCards();
  const card = n.ring === 'waits' ? (n.file ? cardWith(n.file, cards) : cards.find((c) => c.type === 'choice' && c.thing === n.links[0]))?.key : undefined;
  const judge = useToCard(card);
  const thing = n.links[0];
  const file = n.file && nameOfFile(n.file, index);
  const picture = broughtBy(n, index)?.path ?? n.file;
  const what = thing && (n.ring !== 'waits' || !file || nameless(file)) ? index.nameOf(thing) : !file ? 'the film' : nameless(file) ? file.replace('A', 'a') : file;
  const long = isLong('notice', n.words);
  const [ref, seen] = useSeen(long);
  const theirs = long ? threadsIn(state).filter((t) => t.id === n.thread).flatMap(saidIn).filter((s) => s.who === PATRON) : [];
  const line = useLine(long ? { kind: 'notice', shown: n.words, parts: [{ who: n.who[0] ?? 'department', text: n.words }, ...theirs.map((s) => ({ who: PATRON, text: s.words }))] } : undefined, seen);
  const press = () => {
    read(n.tells);
    onGo?.();
    if (n.ring === 'waits') return judge ? judge() : go('/judge');
    go(leadOf(n, index));
  };
  return (
    <li ref={ref}>
      <button type="button" className={`bl-row${n.unread ? ' new' : ''}${on ? ' on' : ''}`} aria-current={on || undefined} onClick={press}>
        <span className="bl-sign">
          {picture ? <Thumb path={picture} width={240} bare /> : <span className="thumb bl-plain"><Icon name={n.ring === 'waits' ? 'eye' : 'words'} size={20} /></span>}
          {n.who[0] && <Face who={n.who[0]} />}
        </span>
        <span className="bl-words">
          <span>{n.who.length > 0 && <><b>{names(n.who)}</b> </>}{deed(n)} <b>{what}</b></span>
          {n.words && <span className={`bl-said${shortClass(line)}`}><ShortWords line={line}>{plain(n.words)}</ShortWords></span>}
        </span>
        <span className="bl-when">{n.timeless ? '' : ago(n.ts)}{n.unread && <i aria-label="not read" />}</span>
      </button>
    </li>
  );
}
