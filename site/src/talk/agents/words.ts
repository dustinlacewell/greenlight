/** What the window of the agents says of one. Pure. */
import type { Agent, AgentPage } from '../../../shared/agent.ts';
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
export function factsOf({ agent, model, memory }: Pick<AgentPage, 'agent' | 'model' | 'memory'>, names: Record<string, string>, now: number): string[] {
  const long = lasts(agent.since, now);
  const time = agent.ended !== undefined ? `Finished ${whenWords(agent, now)}` : /\d/.test(long) ? `Working for ${long}` : 'Just started';
  return [whoIs(agent, names).all, time, ...(model ? [modelWords(model)] : []), ...(memory ? [`${tokens(memory)} tokens`] : [])];
}

/** `mine`: the director said it to the agent. `goesOn`: the same one spoke just before. `ends`: another comes after it, and its time stands under it. */
export interface Speech { is: 'words'; key: string; mine: boolean; text: string; at?: number; goesOn: boolean; ends: boolean }
export type Block = { is: 'steps'; key: string; steps: Step[] } | { is: 'cut'; key: string } | Speech;
/** The talk of the director with one agent: it begins with the brief, and steps that follow one another are one box. */
export function talkOf({ agent, brief, items, cut }: Pick<AgentPage, 'agent' | 'brief' | 'items' | 'cut'>): Block[] {
  const blocks: Block[] = [];
  function say(key: string, mine: boolean, text: string, at?: number): void {
    const last = blocks.at(-1);
    const goesOn = last?.is === 'words' && last.mine === mine;
    if (goesOn) last.ends = false;
    blocks.push({ is: 'words', key, mine, text, goesOn, ends: true, ...(at === undefined ? {} : { at }) });
  }
  if (brief) say('brief', true, brief, agent.since);
  if (cut) blocks.push({ is: 'cut', key: 'cut' });
  for (const item of items) {
    const last = blocks.at(-1);
    if (item.is !== 'step') say(item.id, item.is === 'told', item.text, item.at);
    else if (last?.is === 'steps') last.steps.push(item.step);
    else blocks.push({ is: 'steps', key: item.step.id, steps: [item.step] });
  }
  return blocks;
}
