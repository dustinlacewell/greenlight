/** A room's talk from one row on: that stretch, and the ones before and after it as they are asked for. */
import { useState } from 'react';
import { Talk, type Look } from '../Talk.tsx';
import { useBehind } from '../useHistory.ts';

interface Row { day: string; key: string }

interface StretchProps { row: Row; message?: number; look: Look; earlier?: (r: Row) => void; later?: (r: Row) => void }

function Stretch({ row, message, look, earlier, later }: StretchProps) {
  const { got, none } = useBehind(row.day, row.key);
  if (none) return <p className="hy-none">What was said is not kept.</p>;
  if (!got?.messages?.length) return <p className="hy-none">Reading…</p>;
  return (
    <>
      {earlier && got.before && <button type="button" className="tk-more" onClick={() => earlier(got.before!)}>Earlier</button>}
      <Talk messages={got.messages} message={message} dated look={look} />
      {later && got.after && <button type="button" className="tk-more" onClick={() => later(got.after!)}>Later</button>}
    </>
  );
}

export function WholeTalk({ start, message, look }: { start: { day: string; row: string }; message?: number; look: Look }) {
  const first = { day: start.day, key: start.row };
  const [rows, setRows] = useState<Row[]>([first]);
  return rows.map((r, i) => (
    <Stretch key={`${r.day} ${r.key}`} row={r} message={r.key === first.key && r.day === first.day ? message : undefined} look={look}
      earlier={i === 0 ? (to) => setRows((all) => [to, ...all]) : undefined} later={i === rows.length - 1 ? (to) => setRows((all) => [...all, to]) : undefined} />
  ));
}
