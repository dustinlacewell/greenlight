/** Who is at work, as a sign with their number. Pressed, the panel of all that goes on. */
import type { AtWork, Standing } from '../../../shared/director.ts';
import { Act } from '../../console/Act.tsx';
import { Count } from '../../console/Count.tsx';
import { tipOf } from '../../console/tip/tip.ts';
import { useSlab } from '../../console/useSlab.ts';
import { door, useDoor } from '../../departments/data.ts';
import { live, nowWords, workWords } from '../../director/rows.ts';
import { useAtWork } from './useAtWork.ts';
import { WorkPanel } from './WorkPanel.tsx';

const NOBODY: AtWork[] = [];
interface Props { standing?: Standing; now: number; onStop: (id: string) => void }
export function WorkKey({ standing, now, onStop }: Props) {
  const { open, ofKey: { dark: _, on, ...ofKey }, ofSlab } = useSlab(440, 500);
  const atWork = standing?.atWork ?? NOBODY;
  const at = useAtWork(open, atWork.map((t) => t.id).join(' '));
  const { got: data } = useDoor<{ rows: { id: string; name: string }[] }>(open ? door.list : undefined);
  const names = Object.fromEntries((data?.rows ?? []).map((d) => [d.id, d.name]));
  const doing = standing ? live(nowWords(standing)) : '';
  return (
    <>
      <Act {...ofKey} className="dt-work-key" aria-label={atWork.length ? workWords(atWork) : 'Nothing running'} title={tipOf(atWork.length ? workWords(atWork) : 'Nothing running', doing || undefined)}>
        <Count sign="crew" count={atWork.length} works={atWork.length > 0} />
      </Act>
      <div {...ofSlab} aria-label="At work" className="slab dt-work-slab">
        {open && <WorkPanel doing={doing} works={standing?.state === 'working'} since={standing?.since} at={at} names={names} now={now} onStop={onStop} />}
      </div>
    </>
  );
}
