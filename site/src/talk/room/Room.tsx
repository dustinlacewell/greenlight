/** What room there is, as three plain bars: in the talk itself, in the five hours, in the week. One that is not known is dark. */
import type { Size } from '../../../shared/director.ts';
import { ofFive, ofWeek } from '../../allowance/gauges.ts';
import { useAllowance } from '../../allowance/useAllowance.ts';
import { Gauge } from '../dock/Gauge.tsx';
import { TalkSize } from './TalkSize.tsx';

interface Props { size?: Size; now: number; working: boolean; lost: boolean; onWindow: (tokens: number) => Promise<void>; onCompact: () => Promise<void> }

export function Room({ now, ...ofTalk }: Props) {
  const { allowance } = useAllowance();
  const { lost, ...rest } = ofTalk;
  return <><TalkSize {...rest} disabled={lost} /><Gauge of={ofFive(allowance?.five, now)} /><Gauge of={ofWeek(allowance, now)} /></>;
}
