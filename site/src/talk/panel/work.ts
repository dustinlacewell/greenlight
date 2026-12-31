/** What the panel "At work" says, in its three parts. Pure. */
import type { AtWorkNow, Maker, Runs } from '../../../shared/at-work.ts';
import type { Planned } from '../../../../core/rules/plans.ts';
import { lettersOf, nameFrom, signOf } from '../../departments/signs.ts';
import type { IconName } from '../../deck/icons.tsx';
import { hour } from '../../ui/format.ts';

export interface Who { /** the department, for its face */ id?: string; name: string; sign?: IconName; letters: string; /** the others it works for */ more: number; all: string }
/** The leading department of a maker; none: a helper. `names`: how the departments are called. */
export function whoIs({ departments }: Pick<Maker, 'departments'>, names: Record<string, string>): Who {
  const [first] = departments;
  if (!first) return { name: 'Helper', sign: 'person', letters: 'H', more: 0, all: 'Helper' };
  const called = departments.map((d) => names[d] ?? nameFrom(d));
  return { id: first, name: called[0], sign: signOf(first), letters: lettersOf(called[0]), more: called.length - 1, all: called.join(', ') };
}

/** Who left it running, by department like the makers themselves; nothing where only a bare name is known. */
export function whoseOf({ whose, whoseWords }: Pick<Runs, 'whose' | 'whoseWords'>, makers: Maker[], names: Record<string, string>): string {
  if (whose === 'director') return 'Director';
  const maker = makers.find((m) => m.id === whose || m.job === whose);
  if (maker) return whoIs(maker, names).name;
  return !whose || whose === whoseWords ? '' : whoseWords;
}

/** "under 1 min", "42 min", "2 h 05" */
export function lasts(since: number | undefined, now: number): string {
  if (!since) return '';
  const min = Math.floor(Math.max(0, now - since) / 60_000);
  return min < 1 ? 'now' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}
const DAY = 86_400_000;
/** when it comes next: "9:00 AM", "Thu 9:00 AM" */
export function nextWords({ next, paused }: Pick<Planned, 'next' | 'paused'>, now: number): string {
  if (paused) return 'Paused';
  if (!next) return 'Done';
  return next - now < DAY && new Date(next).getDate() === new Date(now).getDate() ? hour(next) : `${new Date(next).toLocaleDateString('en-GB', { weekday: 'short' })} ${hour(next)}`;
}
/** How the last time went, where that is worth a word. */
export function lastWords({ last, next }: Pick<Planned, 'last' | 'next'>, now: number): string {
  if (!last) return '';
  const why = last.why ? `: ${last.why}` : '';
  if (last.how === 'again') return `Failed${why}.${next ? ` Retry at ${nextWords({ next, paused: false }, now)}` : ''}`;
  if (last.how === 'failed') return `Failed${why}`;
  const when = nextWords({ next: last.at, paused: false }, now);
  return last.how === 'handed' ? `Started ${when}` : `Done ${when}${last.late ? ' (late, the site was off)' : ''}`;
}
export const NOTHING: AtWorkNow = { makers: [], running: [], planned: [] };
