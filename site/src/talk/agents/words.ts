/** What the window of the agents says of one. Pure. */
import type { Agent, AgentItem, AgentPage } from '../../../shared/agent.ts';
import type { Step } from '../../../shared/steps.ts';
import { hour } from '../../ui/format.ts';
import { lasts, whoIs } from '../panel/work.ts';
import { tokens } from '../room/size.ts';

/** "claude-opus-5-6" is "Opus 5.6"; another name stays as it is. */
export function modelWords(id: string): string {
  const [, name, large, small] = /^claude-([a-z]+)-(\d{1,2})(?:-(\d{1,2}))?(?![\d])/.exec(id) ?? [];
  return name ? `${name[0].toUpperCase()}${name.slice(1)} ${[large, small].filter(Boolean).join('.')}` : id;
}
const DAY = 86_400_000;
/** "47 min" of one at work; "1:47 AM" of one that is done */
export const whenWords = ({ since, ended }: Agent, now: number): string => (ended === undefined ? lasts(since, now) : `${now - ended > DAY / 2 ? `${new Date(ended).toLocaleDateString('en-GB', { weekday: 'short' })} ` : ''}${hour(ended)}`);
/** The line under its name. */
export function factsOf({ agent, model, memory }: AgentPage, names: Record<string, string>, now: number): string[] {
  const long = lasts(agent.since, now);
  const time = agent.ended !== undefined ? `Finished ${whenWords(agent, now)}` : /\d/.test(long) ? `Working for ${long}` : 'Just started';
  return [whoIs(agent, names).all, time, ...(model ? [modelWords(model)] : []), ...(memory ? [`${tokens(memory)} tokens`] : [])];
}

export type Block = { is: 'steps'; key: string; steps: Step[] } | Exclude<AgentItem, { is: 'step' }> & { key: string };
/** Steps that follow one another lie in one well. */
export function blocksOf(items: AgentItem[]): Block[] {
  const blocks: Block[] = [];
  for (const item of items) {
    const last = blocks.at(-1);
    if (item.is !== 'step') blocks.push({ ...item, key: item.id });
    else if (last?.is === 'steps') last.steps.push(item.step);
    else blocks.push({ is: 'steps', key: item.step.id, steps: [item.step] });
  }
  return blocks;
}
