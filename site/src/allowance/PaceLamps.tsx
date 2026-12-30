/** The week and the five hours as two plain bars, for the menu and the head of a phone. What they know is in their tip. */
import { Bar } from '../console/Bar.tsx';
import { ofFive, ofWeek, type Gauge } from './gauges.ts';
import { useAllowance } from './useAllowance.ts';

const Lamp = ({ of }: { of: Gauge }) => <p data-tip={of.tip} tabIndex={0}><b className={of.pace && `pace-${of.pace}`}>{of.name}</b><Bar used={of.used} label={of.name} /></p>;
export function PaceLamps() {
  const { allowance, at } = useAllowance();
  return <div className="pace-lamps"><Lamp of={ofWeek(allowance, at)} /><Lamp of={ofFive(allowance?.five, at)} /></div>;
}
