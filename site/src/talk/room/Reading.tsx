/** One meter with its name before it and its value beneath. */
import { Meter } from '../../console/Meter.tsx';
import type { Gauge } from '../../allowance/gauges.ts';

export const Reading = ({ of }: { of: Gauge }) => (
  <span className={`dt-reading${of.warns ? ' warns' : ''}`} title={of.title}>
    <b>{of.name}</b>
    <Meter used={of.used} mark={of.mark} many={8} label={of.title} />
    <span aria-hidden="true">{of.value}</span>
  </span>
);
