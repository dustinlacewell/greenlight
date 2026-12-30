/** One of the plain bars of the dock: a short name and how much is used. All else it knows is in its tip. */
import type { ComponentProps } from 'react';
import { Bar } from '../../console/Bar.tsx';
import type { Gauge as Of } from '../../allowance/gauges.ts';

type Props = { of: Of } & Omit<ComponentProps<'button'>, 'children'>;
export const Gauge = ({ of, className = '', ...rest }: Props) => (
  <button type="button" className={`dt-gauge ${className}`} data-tip={of.tip} data-tip-tap={rest.onClick ? undefined : ''} {...rest}>
    <span className={of.pace && `pace-${of.pace}`}>{of.name}</span><Bar used={of.used} label={of.name} />
  </button>
);
