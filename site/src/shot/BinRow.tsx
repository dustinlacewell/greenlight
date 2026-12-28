/** One job's bin: closed, its newest picture and a count; open, its contact sheet, newest first. */
import { when } from '../ui/format.ts';
import { Thumb } from '../ui/Thumb.tsx';
import { Take, type Sheet } from './Take.tsx';
import { binName, type Bin } from './takes.ts';

export function BinRow({ bin, open, onOpen, ...sheet }: Sheet & { bin: Bin; open: boolean; onOpen: () => void }) {
  const fresh = bin.media.filter((m) => m.mtime > sheet.since).length;
  const marked = bin.media.filter((m) => sheet.picking?.includes(m.path)).length;
  return (
    <li className={`bin${open ? ' open' : ''}`}>
      <button className="bin-head" aria-expanded={open} onClick={onOpen}>
        <Thumb media={bin.face ?? bin.media[0]} />
        <b>{binName(bin.job)}</b>
        <em>{marked > 0 ? `${marked} to compare` : fresh > 0 ? `${fresh} new` : ''}</em>
        <span className="count" />
        <time>{when(bin.newest)}</time>
      </button>
      {open && <div className="sheet">{bin.media.map((m) => <Take key={m.path} media={m} {...sheet} />)}</div>}
    </li>
  );
}
