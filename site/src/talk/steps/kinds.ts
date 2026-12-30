/** What a sign in the box of steps means, and what is left to say beside it. Pure. */
import { NAMES, counted, type Step, type StepKind } from '../../../shared/steps.ts';
import type { IconName } from '../../deck/icons.tsx';

export const SIGNS: Record<StepKind, IconName> = { command: 'command', read: 'page', write: 'pen', look: 'seek', maker: 'crew', message: 'words', web: 'web', other: 'tool' };
export const LABELS: Record<StepKind, string> = { command: 'Command', read: 'Read', write: 'Edit', look: 'Search', maker: 'Agent', message: 'Message', web: 'Web', other: 'Tool' };

type Told = Pick<Step, 'kind' | 'words'>;
/** Older talks have no kind for a message. */
export const kindOf = ({ kind, words }: Told): StepKind => (kind === 'other' && words === 'Writes to a maker' ? 'message' : kind);

/** The words a sign says already, also as older talks have them. */
const SAID = [
  /^(?:Running a command|Runs a command|Running|Starting agent|Gives a maker its work|Sending message|Searching the web|Searches the web|Searching|Reading web page|Reads a web page)(?:: |$)/,
  /^(?:Searching files|Looks through the files|Writes to a maker)$/,
  /^(?:Running|Runs|Reading|Reads|Writing|Writes|Editing|Changes)(?: |$)/,
];
/** What has no sign of its own needs its word. */
const OTHER: [RegExp, string][] = [
  [/^(?:Loading skill: |Opens the instructions for )/, 'Skill: '],
  [/^(?:Stopping a background task|Stops what goes on in the background)$/, 'Stop background task'], [/^(?:Checking a background task|Looks at what goes on in the background)$/, 'Check background task'], [/^Using /, ''], [/^(?:Working|Works)$/, 'Tool'],
];
/** What stands beside the sign: "studio/vision/the-work.md", "Count the gulls". */
export function bareWords(step: Told): string {
  const [kind, { words }] = [kindOf(step), step];
  if (kind === 'other') return OTHER.reduce((w, [from, to]) => w.replace(from, to), words);
  const lead = SAID.find((l) => l.test(words));
  return (lead ? words.replace(lead, '') : words).trim() || LABELS[kind];
}

export interface Counted { kind: StepKind; count: number; /** "9 commands" */ words: string }
/** How many of each kind. In the order they came first, so that none changes its place while more come. */
export function countsOf(steps: Step[]): Counted[] {
  const all = new Map<StepKind, number>();
  for (const step of steps) all.set(kindOf(step), (all.get(kindOf(step)) ?? 0) + 1);
  return [...all].map(([kind, count]) => ({ kind, count, words: counted(count, NAMES[kind]) }));
}
