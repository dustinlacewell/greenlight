/**
 * The crew's pages, shown as text: headings, lists, tables, bold and code. Nothing in a page is ever run.
 * A single line break in a page is a space: its writer broke the line for the width of an editor. In the patron's
 * own words (`own`) a line break is meant, and stays.
 */
import type { ReactNode } from 'react';
import { Linked } from './Linked.tsx';

function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <b key={i}><Linked text={part.slice(2, -2)} /></b>
      : part.startsWith('`') && part.endsWith('`') && part.length > 2 ? <code key={i}><Linked text={part.slice(1, -1)} /></code>
        : <Linked key={i} text={part} />);
}
/** What stands over a column, for a phone, where each cell stands alone. */
const head = (cell = '') => cell.replace(/[*`]/g, '') || undefined;
/** A row begins and ends with a bar; "|step| / distance" is a sentence. */
const isRow = (line: string) => /^\|.*\|\s*$/.test(line);
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

const ITEM = /^(\s*)([-*]|\d+\.) (.*)$/;
/** Plain words that go on with the line before them. */
const goesOn = (line?: string) => !!line?.trim() && !line.startsWith('```') && !isRow(line) && !/^#{1,6} /.test(line) && !ITEM.test(line) && !/^\s*-{3,}\s*$/.test(line);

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
