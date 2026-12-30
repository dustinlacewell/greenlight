/** Who is at work, as a sign with their number. Pressed, the panel of all that goes on: a side of the talk where there is room, else a slab at the key. */
import type { AtWork } from '../../../shared/director.ts';
import { Act } from '../../console/Act.tsx';
import { Count } from '../../console/Count.tsx';
import { tipOf } from '../../console/tip/tip.ts';
import { useSlab } from '../../console/useSlab.ts';
import { live, nowWords, workWords } from '../../director/rows.ts';
import type { WorkSide } from './useWorkSide.ts';
import { Work, type WorkProps } from './Work.tsx';

const NOBODY: AtWork[] = [];
export function WorkKey({ side, ...work }: WorkProps & { side: WorkSide }) {
  const { open, shut, ofKey: { dark: _, on, ...ofKey }, ofSlab } = useSlab(440, 500);
  const { standing } = work;
  const atWork = standing?.atWork ?? NOBODY;
  const words = atWork.length ? workWords(atWork) : 'Nothing running';
  const does = side.fits ? { on: side.open, onClick: side.turn } : ofKey;
  return (
    <>
      <Act {...does} className="dt-work-key" aria-label={words} title={tipOf(words, (standing && live(nowWords(standing))) || undefined)}>
        <Count sign="crew" count={atWork.length} works={atWork.length > 0} />
      </Act>
      {!side.fits && <div {...ofSlab} aria-label="At work" className="slab dt-work-slab">{open && <Work {...work} onAway={shut} />}</div>}
    </>
  );
}
