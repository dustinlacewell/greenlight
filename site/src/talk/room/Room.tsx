/** What room there is, on the line above the writing box: in the talk itself, in the five hours, in the week. What is not known is not drawn. */
import type { Size } from '../../../shared/director.ts';
import { useAllowance } from '../../allowance/useAllowance.ts';
import { ofFive, ofWeek } from '../../allowance/gauges.ts';
import { Reading } from './Reading.tsx';
import { TalkSize } from './TalkSize.tsx';

interface Props { size?: Size; now: number; working: boolean; lost: boolean; onWindow: (tokens: number) => Promise<void>; onCompact: () => Promise<void> }

export function Room({ size, now, working, lost, onWindow, onCompact }: Props) {
  const { allowance } = useAllowance();
  const [five, week] = [ofFive(allowance?.five, now), ofWeek(allowance, now)];
  if (!size && !five && !week) return null;
  return (
    <div className="dt-room" data-help="How full this talk is, how much of the five hours is used, and how much of the week. The mark on the last two is where an even pace would stand. Press Chat to make the talk shorter.">
      {size?.model && <p className="dt-model" title="The model the director works with"><b>{size.model}</b>{size.effort && <span>{size.effort}</span>}</p>}
      {size && <TalkSize size={size} working={working} disabled={lost} onWindow={onWindow} onCompact={onCompact} />}
      {five && <Reading of={five} />}
      {week && <Reading of={week} />}
    </div>
  );
}
