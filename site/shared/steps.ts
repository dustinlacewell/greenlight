/** What the director does between two messages, as the page is told of it: small steps, one box for all that follow the same message. Pure. */

export type StepKind = 'command' | 'read' | 'write' | 'look' | 'maker' | 'message' | 'web' | 'other';
export interface Step {
  id: string;
  /** the last line of the talk when it began: steps with the same `after` are one box. Missing: nothing had been said yet */
  after?: string;
  /** "2027-03-02 14:05" */
  at: string;
  /** in epoch milliseconds */
  began: number;
  /** in milliseconds; missing while it runs, also in the background */
  took?: number;
  kind: StepKind;
  /** one plain line, as it runs: "Reading studio/vision/the-work.md" */
  words: string;
  wrong?: boolean;
  /** a command that came without words for what it is for */
  bare?: boolean;
  /** the director did not wait for its end: it went on in the background */
  beside?: boolean;
  /** the job of the maker whose step it is, under a director from outside; it stands in no box of the talk */
  by?: string;
}
/** One step with all that is kept of it: fetched when it is opened. */
export interface StepWhole extends Step {
  /** the command, or the change to the file, or the maker's order; whole up to MOST_ASKED signs */
  asked?: string;
  /** what came back; of a long one the beginning and the end, with a line between them that says how much is left out */
  said?: string;
}
export const MOST_ASKED = 20_000;
export const MOST_SAID = 8_000;
/** Stands in `said` as a line of its own for each picture that came back; `…/steps/ID/pictures/0` answers the first of them. */
export const PICTURE = '(a picture)';

/** The new ones at the end, and a changed one in the place of the one with its id. */
export function joined<T extends Step>(known: T[], news: T[]): T[] {
  const all = new Map(known.map((s) => [s.id, s]));
  for (const step of news) all.set(step.id, step);
  return [...all.values()];
}

/** The boxes, by the message they stand under. */
export function boxes<T extends Step>(steps: T[]): Map<string | undefined, T[]> {
  const all = new Map<string | undefined, T[]>();
  for (const step of steps) all.set(step.after, [...(all.get(step.after) ?? []), step]);
  return all;
}

export const NAMES: Record<StepKind, [one: string, more: string]> = {
  command: ['command', 'commands'], read: ['file read', 'files read'], write: ['file edited', 'files edited'], look: ['search', 'searches'],
  maker: ['agent', 'agents'], message: ['message', 'messages'], web: ['web page', 'web pages'], other: ['other step', 'other steps'],
};
export const counted = (n: number, [one, more]: [string, string]) => `${n} ${n === 1 ? one : more}`;

/** "8 s", "3 min", "1 h 5 min" */
export function lasted(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
}

/** From the first to the last. Nobody waits for what goes on in the background, so its time is not counted. `now`: up to where one that still runs is counted. */
export const spanOf = (steps: Step[], now?: number): number =>
  Math.max(...steps.map((s) => (s.beside ? s.began : s.began + (s.took ?? Math.max(0, (now ?? s.began) - s.began))))) - Math.min(...steps.map((s) => s.began));

/** "14 steps in 3 min: 9 commands, 4 files read, 1 agent"; "9 commands in 3 min" where all are of one kind. */
export function summed(steps: Step[], now?: number): string {
  if (!steps.length) return '';
  const kinds = (Object.keys(NAMES) as StepKind[]).map((kind) => ({ kind, n: steps.filter((s) => s.kind === kind).length })).filter(({ n }) => n).sort((a, b) => b.n - a.n);
  const each = kinds.map(({ kind, n }) => counted(n, NAMES[kind]));
  const time = ` in ${lasted(spanOf(steps, now))}`;
  if (kinds.length === 1) return `${kinds[0].kind === 'other' ? counted(steps.length, ['step', 'steps']) : each[0]}${time}`;
  return `${counted(steps.length, ['step', 'steps'])}${time}: ${each.join(', ')}`;
}
