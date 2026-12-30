/**
 * The crew's pages, shown as text: headings, lists, quotes, tables and the forms of a line. Nothing in a page is ever run.
 * A single line break in a page is a space: its writer broke the line for the width of an editor. In the patron's
 * own words (`own`) a line break is meant, and stays.
 */
import { Fragment, type ReactNode } from 'react';
import { inlineOf, type Inline } from './inline.ts';
import { Linked } from './Linked.tsx';

const NONE: ReadonlySet<string> = new Set();
/** One reader of a line for the whole site (`inline.ts`), so that code inside bold and slanted words are the same everywhere. */
const drawn = (of: Inline[]): ReactNode => of.map((i, n) => {
  if (i.t === 'plain') return <Linked key={n} text={i.text} />;
  if (i.t === 'code') return <code key={n}><Linked text={i.text} /></code>;
  if (i.t === 'heavy') return <b key={n}>{drawn(i.words)}</b>;
  if (i.t === 'slanted') return <em key={n}>{drawn(i.words)}</em>;
  if (i.t === 'struck') return <s key={n}>{drawn(i.words)}</s>;
  if (i.t === 'picture') return <Fragment key={n}>{i.name}</Fragment>;
  if (i.t === 'named') return <Fragment key={n}>{i.to}</Fragment>;
  if (!/^https?:/.test(i.to)) return <Fragment key={n}>{drawn(i.words)}</Fragment>;
  return <a key={n} className="out" href={i.to} target="_blank" rel="noopener noreferrer">{i.bare ? i.to : drawn(i.words)}</a>;
});
const inline = (text: string): ReactNode => drawn(inlineOf(text, NONE));
/** What stands over a column, for a phone, where each cell stands alone. */
const head = (cell = '') => cell.replace(/[*`]/g, '') || undefined;
/** A row begins and ends with a bar; "|step| / distance" is a sentence. */
const isRow = (line: string) => /^\|.*\|\s*$/.test(line);
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

const ITEM = /^(\s*)([-*]|\d+\.) (.*)$/;
const QUOTE = /^\s*> ?/;
/** Plain words that go on with the line before them. */
const goesOn = (line?: string) => !!line?.trim() && !QUOTE.test(line) && !line.startsWith('```') && !isRow(line) && !/^#{1,6} /.test(line) && !ITEM.test(line) && !/^\s*-{3,}\s*$/.test(line);

export function Markdown({ text, own }: { text: string; own?: boolean }) {
  const lines = text.split('\n');
  const out: ReactNode[] = [];
  /** This line and the ones that go on with it, as one. */
  const whole = (i: number, first: string) => {
    let end = i;
    while (!own && goesOn(lines[end + 1])) end++;
    return { said: [first, ...lines.slice(i + 1, end + 1)].map((l) => l.trim()).join(' '), end };
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (line.startsWith('```')) {
      const code: string[] = [];
      while (++i < lines.length && !lines[i].startsWith('```')) code.push(lines[i]);
      out.push(<pre key={i}>{code.join('\n')}</pre>);
    } else if (QUOTE.test(line)) {
      const quoted: string[] = [];
      for (; i < lines.length && QUOTE.test(lines[i]); i++) quoted.push(lines[i].replace(QUOTE, ''));
      i--;
      out.push(<blockquote key={i}><Markdown own={own} text={quoted.join('\n')} /></blockquote>);
    } else if (isRow(line)) {
      const rows: string[][] = [];
      for (; i < lines.length && isRow(lines[i]); i++) if (!/^\|[\s|:-]+\|?$/.test(lines[i])) rows.push(cells(lines[i]));
      i--;
      out.push(<table key={i}><tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j} data-head={k ? head(rows[0][j]) : undefined}>{inline(c)}</td>)}</tr>)}</tbody></table>);
    } else if (/^#{1,6} /.test(line)) out.push(<h4 key={i}>{inline(line.replace(/^#+ /, ''))}</h4>);
    else if (ITEM.test(line)) {
      const m = ITEM.exec(line)!;
      const { said, end } = whole(i, m[3]);
      out.push(<p key={i} className="item" data-mark={/\d/.test(m[2]) ? m[2] : '•'} style={{ marginLeft: m[1].length * 6 }}>{inline(said)}</p>);
      i = end;
    } else {
      const { said, end } = whole(i, line);
      out.push(<p key={i}>{inline(said)}</p>);
      i = end;
    }
  }
  return <div className="md">{out}</div>;
}
