/** The hour check of the settings, shown among the planned events. It is kept by director/inbox/hour.ts. Pure. */
import type { Planned } from '../../../core/rules/plans.ts';

const HOUR = 3600_000;
export const hourEntry = (page: string, last: number | undefined, now: number): Planned => ({
  id: 'hour', title: 'The hour check', words: `Do what the page \`${page}\` says. It is set in greenlight.json (director.hour).`,
  when: { every: 'hour', minute: new Date(last ?? now).getMinutes() }, whenWords: 'every hour', next: Math.max(now, (last ?? now) + HOUR), paused: false, fixed: true,
  ...(last === undefined ? {} : { last: { at: last, how: 'handed' } }),
});
