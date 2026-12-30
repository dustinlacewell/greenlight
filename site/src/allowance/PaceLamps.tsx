/** The week and the five hours as two short meters, for the menu and the head of a phone. What is not known is not drawn. */
import { Meter } from '../console/Meter.tsx';
import { ofFive, ofWeek, type Gauge } from './gauges.ts';
import { useAllowance } from './useAllowance.ts';

/** `more`: its value too, beneath */
const Lamps = ({ of, more }: { of: Gauge; more?: boolean }) => (
  <p className={of.warns ? 'warns' : ''} title={of.title}><b>{of.name}</b><Meter used={of.used} mark={of.mark} many={8} label={of.title} />{(more || of.warns) && <span aria-hidden="true">{of.value}</span>}</p>
);
export function PaceLamps() {
  const { allowance, at } = useAllowance();
  const [week, five] = [ofWeek(allowance, at), ofFive(allowance?.five, at)];
  return week || five ? <div className="pace-lamps">{week && <Lamps of={week} />}{five && <Lamps of={five} more />}</div> : null;
}
