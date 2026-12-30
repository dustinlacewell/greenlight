/** The planned events as a source of the inbox. What became of each run is written back beside its event, for the page. */
import type { LastRun } from '../../../../core/formats/planned.ts';
import { isPlan, takeDue, type Due } from '../../../../core/rules/plans.ts';
import { type Plan } from '../../../../core/formats/planned.ts';
import { readPlans, rewritePlans } from '../../planned/store.ts';
import { whenWords } from '../../../../core/formats/planned.ts';
import { clockText } from '../../../../core/formats/times.ts';
import type { Box } from './box.ts';
import { step, type Inbox, type Source } from './inbox.ts';
import { QUIET } from '../../base/quiet.ts';

/** Pure. */
export const dueWords = ({ plan, at, late }: Due): string => `[The site: a planned event is due (${plan.id}, ${whenWords(plan.when)}). It was written down earlier; the patron is not writing to you now. ${
  late ? `It was due at ${clockText(new Date(at))}: nobody was there to hand it over, so it comes late, and only once. See whether it still makes sense. ` : ''
}If you are in the middle of a step, finish it first. Do what it says, then go on with your work. What you write is shown to the patron: if there is nothing they need to hear, write only ${QUIET}, which is not shown.]\n\n<planned title="${plan.title.replaceAll('"', "'")}">\n${plan.words}\n</planned>`;

const planOf = (id: string): string | undefined => (id.startsWith('plan:') ? id.split(':')[1] : undefined);

/**
 * The events of which a run is in the inbox still: their other times wait until that one is over. A run that the event
 * does not know of yet, after a fall, is not held: it is written down then.
 */
export const openPlans = (inbox: Inbox, plans: Plan[]): Set<string> => new Set(plans.filter((p) => inbox.items.some((i) => i.id === `plan:${p.id}:${p.last?.due}`)).map((p) => p.id));

export const planWakes: Source<{ plans: Plan[]; open: Set<string> }> = ({ plans, open }, now) =>
  takeDue(plans, now, open).due.map((due) => ({ id: `plan:${due.plan.id}:${due.at}`, from: 'plan', words: dueWords(due), at: now }));

/** Where the run stands that was handed out last; nothing where the inbox does not say. */
function outcome(inbox: Inbox, id: string, last: LastRun): Pick<LastRun, 'how' | 'why'> | undefined {
  const run = `plan:${id}:${last.due}`;
  const open = inbox.items.find((i) => i.id === run);
  if (open) return open.why ? { how: 'again', why: open.why } : { how: 'handed' };
  const failed = inbox.failed.find((f) => f.id === run);
  if (failed) return { how: 'failed', why: failed.why };
  return Object.hasOwn(inbox.done, run) ? { how: 'done' } : undefined;
}

/** The same list where nothing changed. */
export function marked(plans: Plan[], inbox: Inbox): Plan[] {
  let changed = false;
  const next = plans.map((p) => {
    if (!isPlan(p) || !p.last || (p.last.how !== 'handed' && p.last.how !== 'again')) return p;
    const is = outcome(inbox, p.id, p.last);
    if (!is || (is.how === p.last.how && is.why === p.last.why)) return p;
    changed = true;
    const { why: _, ...last } = p.last;
    return { ...p, last: { ...last, ...is } };
  });
  return changed ? next : plans;
}

/** Waiting runs of events that were taken away or paused since. */
export function dropped(inbox: Inbox, plans: Plan[]): string[] {
  const on = new Set(plans.filter((p) => isPlan(p) && !p.paused).map((p) => p.id));
  return inbox.items.filter((i) => i.state === 'waits' && i.from === 'plan' && !on.has(planOf(i.id)!)).map((i) => i.id);
}

/** A run that is written down as handed out can't be due once more. */
export function gonePlans(inbox: Inbox, plans: Plan[]): string[] {
  return [...Object.keys(inbox.done), ...inbox.failed.map((f) => f.id)].filter((id) => {
    if (!planOf(id)) return false;
    const plan = plans.find((p) => p.id === planOf(id));
    return !plan || (isPlan(plan) && plan.from >= Number(id.split(':')[2]) && plan.last?.how !== 'handed' && plan.last?.how !== 'again');
  });
}

/** The run is in the inbox before the event says it was handed out: a fall between brings the same id again. */
export async function planTurn(root: string, box: Box, now: number): Promise<void> {
  const before = readPlans(root);
  const open = openPlans(box.read(), before);
  const wakes = planWakes({ plans: before, open }, now);
  const inbox = await box.change((old) => step(step(old, { is: 'came', wakes }), { is: 'withdrawn', ids: dropped(old, readPlans(root)) }));
  const plans = await rewritePlans(root, (all) => marked(takeDue(all, now, open).plans, inbox));
  await box.change((old) => step(old, { is: 'forgot', ids: gonePlans(inbox, plans) }));
}
