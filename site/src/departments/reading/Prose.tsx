/** A page's words as a page: set in blocks, its pictures in their place, its links leading inside the site. */
import { Fragment, useMemo, type ReactNode } from 'react';
import type { Links } from '../../../server/departments/shapes.ts';
import { thumbUrl } from '../../api.ts';
import { open } from '../../things/open.ts';
import { fileThing, talkThing } from '../../things/thing.ts';
import { hours } from '../../ui/format.ts';
import { addressOf, isTalk, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';
import { blocksOf, type Block } from './blocks.ts';
import { inlineOf, wordsIn, type Inline } from '../../ui/inline.ts';

interface Setting { links: Links; known: ReadonlySet<string>; whose?: Whose; /** hours of the day in it are ours, and read as ours do */ ours: boolean }

/** A thing of ours that is named in a text: a page, a talk, or a picture that opens over the page. */
function Named({ to, words, s }: { to: string; words?: ReactNode; s: Setting }) {
  const target = s.links[to];
  if (!target) return <>{words}</>;
  if (target.kind === 'picture') return <button type="button" className="dp-link" onClick={() => open(fileThing(target.path, { name: target.title }))}>{words ?? target.title}</button>;
  if (isTalk(target.path)) return <button type="button" className="dp-link" onClick={() => open(talkThing(target.path))}>{words ?? target.title}</button>;
  const at = addressOf(target.path, s.whose);
  return at ? <Go to={at}>{words ?? target.title}</Go> : <>{words ?? target.title}</>;
}

function Picture({ to, name, s }: { to: string; name: string; s: Setting }) {
  const target = s.links[to];
  if (target?.kind !== 'picture') return null;
  return (
    <button type="button" className="dp-figure" onClick={() => open(fileThing(target.path, { name: name || target.title }))}>
      <img src={thumbUrl(target.path, undefined, 960)} alt={name || target.title} loading="lazy" />
      {name && <span>{name}</span>}
    </button>
  );
}

function Line({ of, s }: { of: Inline[]; s: Setting }) {
  return of.map((i, n) => {
    if (i.t === 'plain') return <Fragment key={n}>{s.ours ? hours(i.text) : i.text}</Fragment>;
    if (i.t === 'code') return <code key={n}>{i.text}</code>;
    if (i.t === 'heavy') return <strong key={n}><Line of={i.words} s={s} /></strong>;
    if (i.t === 'slanted') return <em key={n}><Line of={i.words} s={s} /></em>;
    if (i.t === 'struck') return <s key={n}><Line of={i.words} s={s} /></s>;
    if (i.t === 'picture') return <Picture key={n} to={i.to} name={i.name} s={s} />;
    if (i.t === 'named') return <Named key={n} to={i.to} s={s} />;
    if (/^https?:/.test(i.to)) return <a key={n} href={i.to} target="_blank" rel="noopener noreferrer"><Line of={i.words} s={s} /></a>;
    return <Named key={n} to={i.to} words={<Line of={i.words} s={s} />} s={s} />;
  });
}

const Text = ({ text, s }: { text: string; s: Setting }) => <Line of={inlineOf(text, s.known)} s={s} />;

function Table({ head, rows, s }: { head: string[]; rows: string[][]; s: Setting }) {
  // On a phone each row is a small list, and every cell carries the name of its column.
  const names = head.map((h) => wordsIn(inlineOf(h, s.known)));
  return (
    <div className="dp-table">
      <table>
        {head.length > 0 && <thead><tr>{head.map((h, i) => <th key={i} scope="col"><Text text={h} s={s} /></th>)}</tr></thead>}
        <tbody>{rows.map((row, r) => <tr key={r}>{row.map((c, i) => <td key={i} data-name={names[i] || undefined} className={c ? '' : 'none'}><Text text={c} s={s} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function One({ b, s }: { b: Block; s: Setting }) {
  if (b.t === 'heading') {
    const Tag = (['h2', 'h2', 'h3', 'h4', 'h4', 'h4'] as const)[b.level - 1];
    return <Tag><Text text={b.text} s={s} /></Tag>;
  }
  if (b.t === 'text') return <p><Text text={b.text} s={s} /></p>;
  if (b.t === 'code') return <pre><code>{b.text}</code></pre>;
  if (b.t === 'line') return <hr />;
  if (b.t === 'quote') return <blockquote><Blocks of={b.blocks} s={s} /></blockquote>;
  if (b.t === 'table') return <Table head={b.head} rows={b.rows} s={s} />;
  const items = b.items.map((item, i) => {
    const [first, ...rest] = item.blocks;
    return (
      <li key={i} className={item.done === undefined ? undefined : item.done ? 'done' : 'open'}>
        {first?.t === 'text' ? <Text text={first.text} s={s} /> : first && <One b={first} s={s} />}
        <Blocks of={rest} s={s} />
      </li>
    );
  });
  return b.from === undefined ? <ul>{items}</ul> : <ol start={b.from}>{items}</ol>;
}

const Blocks = ({ of, s }: { of: Block[]; s: Setting }) => of.map((b, i) => <One key={i} b={b} s={s} />);

export function Prose({ text, links, whose, ours = false }: { text: string; links: Links; whose?: Whose; ours?: boolean }) {
  const blocks = useMemo(() => blocksOf(text), [text]);
  const s = useMemo(() => ({ links, whose, ours, known: new Set(Object.keys(links)) }), [links, whose, ours]);
  return <div className="dp-prose"><Blocks of={blocks} s={s} /></div>;
}
