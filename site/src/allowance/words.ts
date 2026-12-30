/** The pace in words. Pure. */
import type { Pace } from '../../../core/rules/pace.ts';

/** "24 %" and "behind"; "On" and "pace" */
export const paceWords = ({ by }: Pick<Pace, 'by'>): { much: string; which: string } =>
  (by ? { much: `${Math.abs(by)}\u00a0%`, which: by > 0 ? 'ahead' : 'behind' } : { much: 'On', which: 'pace' });

export const paceTitle = ({ used, even, by }: Pace, resets: string): string =>
  `${by ? `${Math.abs(by)} % ${by > 0 ? 'ahead of' : 'behind'} an even pace` : 'On an even pace'}: ${Math.round(used)} % of the week's tokens is used, an even pace would be at ${Math.round(even)} %. Resets ${resets}.`;
