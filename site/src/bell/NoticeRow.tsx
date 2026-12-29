/** One row: its small picture with the face of who did it, what they did on what and the first words, and how long ago. */
import type { Notice } from '../../shared/notices.ts';
import { Icon } from '../deck/icons.tsx';
import { Face } from '../threads/Face.tsx';
import { cardWith, nameless, nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { useCards, useToCard } from '../things/waits.ts';
import { ago } from '../ui/ago.ts';
import { Thumb } from '../ui/Thumb.tsx';
import { plain } from '../ui/words.ts';
import { go } from '../route.ts';
import { DIRECTORS_PAGE, isDirectors, leadOf } from './lead.ts';
import { read } from './useNotices.ts';
import { deed, names } from './words.ts';

export function NoticeRow({ of: n, on, onGo }: { of: Notice; on?: boolean; onGo?: () => void }) {
  const { index } = useHere();
  const cards = useCards();
  const card = n.ring === 'waits' ? (n.file ? cardWith(n.file, cards) : cards.find((c) => c.type === 'choice' && c.thing === n.links[0]))?.key : undefined;
  const judge = useToCard(card);
  const thing = n.links[0];
  const file = n.file && nameOfFile(n.file, index);
  const what = thing && (n.ring !== 'waits' || !file || nameless(file)) ? index.nameOf(thing) : !file ? 'the film' : nameless(file) ? file.replace('A', 'a') : file;
  const ofDirector = isDirectors(n);
  const press = () => {
    read(n.tells);
    onGo?.();
    if (ofDirector) return go(`${DIRECTORS_PAGE}#${n.said}`);
    if (n.ring === 'waits') return judge ? judge() : go('/judge');
    go(leadOf(n, index));
  };
  return (
    <li>
      <button type="button" className={`bl-row${n.unread ? ' new' : ''}${on ? ' on' : ''}`} aria-current={on || undefined} onClick={press}>
        <span className="bl-sign">
          {n.file ? <Thumb path={n.file} width={240} /> : <span className="thumb bl-plain"><Icon name={n.ring === 'waits' ? 'eye' : 'words'} size={20} /></span>}
          {n.who[0] && <Face who={n.who[0]} />}
        </span>
        <span className="bl-words">
          <span>{n.who.length > 0 && <><b>{names(n.who)}</b> </>}{deed(n)}{!ofDirector && <> <b>{what}</b></>}</span>
          {n.words && <span className="bl-said">{plain(n.words)}</span>}
        </span>
        <span className="bl-when">{n.timeless ? '' : ago(n.ts)}{n.unread && <i aria-label="not read" />}</span>
      </button>
    </li>
  );
}
