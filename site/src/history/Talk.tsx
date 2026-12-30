/** A talk word for word, its pictures between the messages. A long message shows how it begins until it is asked for. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { dayOf, type Message } from '../../shared/history.ts';
import { roomAt } from '../departments/address.ts';
import { isLong, lead } from '../desk/studio/fold.ts';
import { kindOfPath } from '../shot/kind.ts';
import { day, hours } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Markdown } from '../ui/Markdown.tsx';
import { interleave, type Between } from './around/interleave.ts';
import { bringTo } from './bring.ts';
import { Files } from './Files.tsx';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const nameIn = (path: string) => path.split(/[\\/]/).pop()!;
/** A copy the chronicler kept has the day and the hour before its name, and may be of another file type. */
const sameWork = (path: string, open: string) => {
  const own = (p: string) => nameIn(p).replace(/^\d\d-\d{6}-/, '').replace(/\.\w+$/, '');
  return own(path) === own(open) && kindOfPath(path) === kindOfPath(open);
};
const WHY = { brought: 'Brought it', newer: 'Brought a newer one' };

/** `opens`: a picture or film opens over the page instead of playing where it stands. `here`: the one that is open already, not shown twice. `stays`: something stands above the talk, which is not scrolled away to the meant message. */
export interface Look { opens?: boolean; width?: number; here?: string; stays?: boolean }

function Pictures({ named, look: { width = 780, ...look } }: Pick<Message, 'named'> & { look: Look }) {
  const all = named.flatMap((n) => (n.shot ? [n.shot] : [])).filter((s, i, some) => some.findIndex((o) => o.path === s.path) === i);
  const here = all.filter((s) => !look.here || !sameWork(s.path, look.here));
  const [gone, later] = [named.filter((n) => !n.shot), named.filter((n) => n.shot && n.later)];
  return (
    <>
      <Files files={here} width={width} opens={look.opens} />
      {later.length > 0 && <small>{later.length === all.length ? 'This is how it looks today. It was made anew after this message.' : `Made anew after this message: ${later.map((n) => nameIn(n.name)).join(', ')}`}</small>}
      {gone.length > 0 && <small>No longer there: {gone.map((n) => nameIn(n.name)).join(', ')}</small>}
    </>
  );
}

interface SaidProps { m: Message; to?: string; on: boolean; /** what the director gave a maker to do is written for a machine, and stands behind a press */ order?: boolean; look: Look }

function Said({ m, to, on, order, look }: SaidProps) {
  const text = hours(m.text);
  const long = isLong(text);
  // Where a whole talk is read, the meant message stands open; beside a thing it is folded like the rest.
  const [open, setOpen] = useState(on && !m.part && !look.opens);
  const me = useRef<HTMLLIElement>(null);
  useEffect(() => { if (on && !look.stays) bringTo(me.current?.closest('.hy-inside, .tk-scroll') as HTMLElement | null, me.current, true); }, [on]);
  const [first, rest] = lead(text);
  // Of a message to several only the paragraphs that speak of the file stand, with the pictures they name.
  const part = !open && m.part ? hours(m.part) : undefined;
  const named = part ? m.named.filter((n) => part.includes(nameIn(n.name).replace(/\.\w+$/, ''))) : m.named;
  const time = <time>{hours(m.hour)}</time>;
  return (
    <li ref={me} className={`${m.director ? 'director' : ''}${on ? ' on' : ''}`}>
      {m.why && <p className="tk-why">{WHY[m.why]}</p>}
      <header><b>{m.dept ? <Link to={roomAt(m.dept)}>{cap(m.who)}</Link> : cap(m.who)}</b>{to ? <Link to={to} title="The address of this message">{time}</Link> : time}</header>
      {part ? <Markdown text={part} /> : !open && order ? null : long && !open ? <p className="hy-peek"><b>{first}</b> {rest}</p> : <Markdown text={text} />}
      {(long || order || m.part) && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fold' : order ? 'Read the order' : 'Read all'}</button>}
      {(open || !order) && <Pictures named={named} look={look} />}
    </li>
  );
}

interface TalkProps {
  messages: Message[];
  message?: number;
  /** the address of a message, where it has one */
  at?: (n: number) => string;
  /** the first message is an order */
  order?: boolean;
  /** what stands among the messages at its own moment */
  between?: Between<ReactNode>[];
  /** the messages lie on several days: each day is named */
  dated?: boolean;
  look?: Look;
}

export function Talk({ messages, message, at, order, between = [], dated, look = {} }: TalkProps) {
  if (!messages.length && !between.length) return <p className="hy-none">What was said is not kept.</p>;
  let last = '';
  return (
    <ol className="hy-talk">
      {interleave(messages, between).map((item) => {
        const of = item.ts && dated ? dayOf(item.ts) : last;
        const head = of !== last ? <li key={`day ${of}`} className="tk-day">{day(item.ts!)}</li> : null;
        last = of;
        if ('node' in item) return [head, <li key={item.key} className="tk-yours">{item.node}</li>];
        const { m, i } = item;
        return [head, <Said key={`${m.ts ?? ''} ${i}`} m={m} to={at?.(i)} on={i === message} order={order && i === 0 && m.director && messages.length > 1} look={look} />];
      })}
    </ol>
  );
}
