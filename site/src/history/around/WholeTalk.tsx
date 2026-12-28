/** A room's talk from one row on: that stretch, and the ones before and after it as they are asked for. */
import { useState, type ReactNode } from 'react';
import { Talk, type Look } from '../Talk.tsx';
import { useBehind } from '../useHistory.ts';
import type { Between } from './interleave.ts';

interface Row { day: string; key: string }
/** What was said of a thing this long after the last message still belongs under it. */
const AFTER = 30 * 60_000;

interface StretchProps { row: Row; message?: number; yours: Between<ReactNode>[]; look: Look; earlier?: (r: Row) => void; later?: (r: Row) => void }

function Stretch({ row, message, yours, look, earlier, later }: StretchProps) {
  const { got, none } = useBehind(row.day, row.key);
  if (none) return <p className="hy-none">What was said is not kept.</p>;
  if (!got?.messages?.length) return <p className="hy-none">Reading…</p>;
  const [from, till] = [got.messages[0].ts ?? 0, got.messages[got.messages.length - 1].ts ?? 0];
  return (
    <>
      {earlier && got.before && <button type="button" className="tk-more" onClick={() => earlier(got.before!)}>Earlier</button>}
      <Talk messages={got.messages} message={message} between={yours.filter((y) => y.ts >= from && y.ts <= till + AFTER)} dated look={look} />
      {later && got.after && <button type="button" className="tk-more" onClick={() => later(got.after!)}>Later</button>}
    </>
  );
}

export function WholeTalk({ start, message, yours, look }: { start: { day: string; row: string }; message?: number; yours: Between<ReactNode>[]; look: Look }) {
  const first = { day: start.day, key: start.row };
  const [rows, setRows] = useState<Row[]>([first]);
  return rows.map((r, i) => (
    <Stretch key={`${r.day} ${r.key}`} row={r} message={r.key === first.key && r.day === first.day ? message : undefined} yours={yours} look={look}
      earlier={i === 0 ? (to) => setRows((all) => [to, ...all]) : undefined} later={i === rows.length - 1 ? (to) => setRows((all) => [...all, to]) : undefined} />
  ));
}
