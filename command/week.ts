/** Where the token budget stands now: the week of the settings, and what the site last heard of the plan. */
import { readHeard, type Heard } from '../core/formats/allowance.ts';
import { fixed } from '../core/formats/numbers.ts';
import { stripOf } from '../core/formats/text.ts';
import { when } from '../core/formats/times.ts';
import { page } from '../core/production.ts';
import { follows, spoken, wanted } from '../core/rules/pace.ts';
import type { Desk } from './command.ts';

type At = Pick<Desk, 'production' | 'now'>;
/** `line`: per cent that should be used by now; nothing where no week is known. `heard`: nothing where the site says nothing of now. */
export interface Week { heard?: Heard; line?: number }

export function weekNow({ production: p, now }: At): Week {
  const at = now();
  const { starts, ends, from, aim } = p.settings.week;
  const heard = readHeard(page(p, `${p.pages.own}/allowance.json`), at.getTime());
  return { heard, line: wanted({ starts: when(starts, at), ends: when(ends, at), from, aim }, at.getTime(), heard?.week.resets) };
}

/** For the clock: what the site heard, else one line when a week is set. */
export function standing(desk: At): string[] {
  const { heard, line } = weekNow(desk);
  if (line === undefined) return [];
  if (heard) return [...spoken(heard, line), `${follows(heard.week.used, line, heard)}. To write it down: greenlight pace`];
  const last = page(desk.production, desk.production.pages.pace).split('\n').findLast((row) => row.startsWith('| 2'));
  return [`${fixed(line, 0)} per cent should be used by now; ${last ? `last row: ${stripOf(last, '| ')}` : 'nobody has written it down yet'}. greenlight pace NUMBER`];
}
