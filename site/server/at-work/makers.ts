/**
 * Which job a running maker does. Two things must agree, or it is a helper: its brief names one job (`greenlight begin
 * JOB …`), and the production's list says that this job began after the maker was started (docs/formats/begun.md). Where the
 * step that started it is not known any more, its brief as Claude Code keeps it stands in, and any line of that job counts. Pure.
 */
import type { Maker } from '../../shared/at-work.ts';
import type { AtWork } from '../../shared/director.ts';
import type { Step, StepWhole } from '../../shared/steps.ts';
import { stamp } from '../../../core/formats/times.ts';
import { unix } from '../../../core/formats/text.ts';
import type { Brief } from './brief.ts';

const MINUTE = 60_000;

/** One line of the list of who began. */
export interface Began { at: number; job: string; departments: string[] }
/** Newest last. */
export const readBeginnings = (page: string): Began[] => [...unix(page).matchAll(/^- (\S+ \S+) \| (\S+) \| \S+ \| (.*)$/gm)]
  .map((m) => ({ at: stamp(m[1]), job: m[2], departments: m[3].split(/\s+/).filter(Boolean) })).filter((b) => !Number.isNaN(b.at));

/** Nothing where the brief names none, or more than one. */
export function jobIn(brief: string): string | undefined {
  const jobs = new Set([...brief.matchAll(/\bgreenlight(?:\.exe)? begin ([a-z0-9][a-z0-9-]*)(?=[\s`'"]|$)/g)].map((m) => m[1]));
  return jobs.size === 1 ? [...jobs][0] : undefined;
}

/** The step of the director that started it: its answer names the maker, as Claude Code writes it. */
export const makerOf = (step: Pick<StepWhole, 'said'>): string | undefined => /\bagentId: ([\w-]+)/.exec(step.said ?? '')?.[1];
/** The same for a command that goes on in the background. */
export const commandOf = (step: Pick<StepWhole, 'said'>): string | undefined => /\bbackground with ID: ([\w-]+)/.exec(step.said ?? '')?.[1];

export function makerNow(one: AtWork, step: StepWhole | undefined, began: Began[], brief?: Brief): Maker {
  const job = jobIn((step ? step.asked : brief?.asked) ?? '');
  // The list knows only minutes.
  const line = job ? began.findLast((b) => b.job === job && (!step || b.at >= step.began - MINUTE)) : undefined;
  const since = step?.began ?? brief?.at ?? one.since;
  return { id: one.id, what: one.what, ...(line ? { job } : {}), departments: line?.departments ?? [], ...(since ? { since } : {}), ...(one.doing ? { doing: one.doing } : {}) };
}

/** What each step of the director started, by the id of what runs. A step that is over is looked at once, its answer never changes. */
export function startedBy(whole: (id: string) => StepWhole | undefined): (steps: Step[]) => Map<string, StepWhole> {
  const seen = new Map<string, { id: string; step: StepWhole } | null>();
  return (steps) => {
    for (const s of steps) {
      if (seen.has(s.id) || (s.kind !== 'maker' && s.kind !== 'command')) continue;
      if (!s.beside) { if (s.took !== undefined) seen.set(s.id, null); continue; }
      const step = whole(s.id);
      const id = step && (step.kind === 'maker' ? makerOf(step) : commandOf(step));
      seen.set(s.id, id ? { id, step } : null);
    }
    return new Map([...seen.values()].flatMap((one) => (one ? [[one.id, one.step]] : [])));
  };
}
