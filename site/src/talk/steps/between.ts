/** Where the boxes of steps stand in the talk: each under the line it follows. Pure. */
import type { Said } from '../../../shared/director.ts';
import { boxes, type Step } from '../../../shared/steps.ts';
import type { Row } from '../../director/rows.ts';

export interface StepsRow { is: 'steps'; key: string; steps: Step[] }
export type Shown = Row | StepsRow;

/** The row in which each line of the talk is seen. One that is not seen itself (an answer, a question that still waits) belongs to the row before it. */
function rowOf(said: Said[], rows: Row[]): Map<string, string | undefined> {
  const own = new Map(rows.flatMap((r) => (r.is === 'questions' ? r.list.flatMap((q) => [[q.one.id, r.key], ...(q.answer ? [[q.answer.id, r.key]] : [])]) : r.is === 'day' ? [] : [[r.one.id, r.key]]) as [string, string][]));
  let last: string | undefined;
  return new Map(said.map((s) => [s.id, (last = own.get(s.id) ?? last)]));
}

/** Steps of a line that is not here, because older messages were not fetched, are left out. Boxes with nothing seen between them are one. */
export function withSteps(said: Said[], rows: Row[], steps: Step[], earlier: boolean): Shown[] {
  if (!steps.length) return rows;
  const at = rowOf(said, rows);
  const under = new Map<string | undefined, StepsRow>();
  for (const [after, own] of boxes(steps)) {
    if (after === undefined ? earlier : !at.has(after)) continue;
    const row = after === undefined ? undefined : at.get(after);
    const box = under.get(row);
    if (box) box.steps = [...box.steps, ...own];
    else under.set(row, { is: 'steps', key: `steps ${row ?? ''}`, steps: own });
  }
  const first = under.get(undefined);
  return [...(first ? [first] : []), ...rows.flatMap((r) => (under.has(r.key) ? [r, under.get(r.key)!] : [r]))];
}

/** The box at the foot goes on while the director is busy: it is the line that says what it does now. */
export const goesOn = (rows: Shown[], busy: boolean): StepsRow | undefined => {
  const last = rows.at(-1);
  return busy && last?.is === 'steps' ? last : undefined;
};
/** The director waits for its end. */
export const runs = (step: Step): boolean => step.took === undefined && !step.beside;
/** The newest that still runs. */
export const atHand = (steps: Step[]): Step | undefined => steps.findLast(runs);
/** Whether a box has to be drawn again. */
export const sameSteps = (a: Step[], b: Step[]): boolean => a.length === b.length && a.every((s, i) => s === b[i]);
