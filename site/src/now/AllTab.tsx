/** Everything that happened to an effort in one order of time, newest first, days parted. */
import { useHere } from '../things/here.tsx';
import { Lines } from '../lines/Lines.tsx';
import { useLines } from '../lines/useLines.ts';
import { InSight } from '../ui/InSight.tsx';
import type { TabProps } from './EffortPage.tsx';
import { dayHeads } from './day-heads.tsx';
import { Waits } from './Waits.tsx';

export function AllTab({ row }: TabProps) {
  const { lines, more, older, lost } = useLines(`/api/effort/${encodeURIComponent(row.id)}`, useHere().film);
  if (!lines) return <Waits lost={lost} />;
  if (!lines.length) return <p className="nothing-yet">Nothing has happened here yet. The first picture or the first word will stand here.</p>;
  return (
    <>
      <Lines lines={lines} thing={row.thing ?? 'film'} before={dayHeads(lines, (l) => l.key, (l) => l.ts)} />
      {more && <InSight key={lines.length} className="lines-more" onSight={older}><button type="button" onClick={older}>Show what was before</button></InSight>}
    </>
  );
}
