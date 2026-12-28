/** What they said about an effort, and what came of each. */
import { PairRow } from '../desk/words/PairRow.tsx';
import { pairsOf } from '../desk/words/pairs.ts';
import { useLines } from '../lines/useLines.ts';
import { useHere } from '../things/here.tsx';
import { InSight } from '../ui/InSight.tsx';
import { dayHeads } from './day-heads.tsx';
import type { TabProps } from './EffortPage.tsx';
import { Waits } from './Waits.tsx';

export function WordsTab({ row }: TabProps) {
  const { film, index } = useHere();
  const { lines, more, older, lost } = useLines(`/api/effort/${encodeURIComponent(row.id)}/words`, film);
  if (!lines) return <Waits lost={lost} />;
  const pairs = pairsOf(lines.flatMap((l) => (l.entry ? [l.entry] : [])));
  if (!pairs.length) return <p className="nothing-yet">You have not said anything about this yet. The field below is the place for it.</p>;
  const heads = dayHeads(pairs, (p) => p.e.id, (p) => p.e.ts);
  return (
    <>
      <ol className="lines said-came">{pairs.map((p) => <li key={p.e.id}>{heads[p.e.id]}<PairRow pair={p} film={film} index={index} newest={false} /></li>)}</ol>
      {more && <InSight key={lines.length} className="lines-more" onSight={older}><button type="button" onClick={older}>Show what was before</button></InSight>}
    </>
  );
}
