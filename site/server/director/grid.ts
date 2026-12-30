/** The models and efforts there are, from what Claude Code tells of them, and whether a choice is one of them. Pure. */
import type { Effort, Model, Models, Pair } from '../../shared/models.ts';

/** Of what the library tells of a model, the parts used here. `overflow`: not named in its types. */
export interface Told { value: string; resolvedModel?: string; displayName: string; description?: string; supportedEffortLevels?: readonly string[]; overflow?: unknown }

/** "xhigh" has no word of its own: the x stands apart. */
const nameOf = (effort: string): string => effort.replace(/^x(?=high$)/, 'x-').replace(/^./, (c) => c.toUpperCase());

/** All the levels in one order: each model tells its own from the least to the most, and some leave one out. */
export function inOrder(lists: readonly (readonly string[])[]): string[] {
  const all: string[] = [];
  for (const list of [...lists].sort((a, b) => b.length - a.length)) {
    list.forEach((level, i) => { if (!all.includes(level)) all.splice(i ? all.indexOf(list[i - 1]) + 1 : 0, 0, level); });
  }
  return all;
}

/** `holds`: by the id. The row "default" is left out where another one runs the very same model: it would be the same row twice. */
export function gridIn(told: readonly Told[], holds: ReadonlyMap<string, number> = new Map()): { models: Model[]; efforts: Effort[] } {
  const twice = (one: Told) => one.value === 'default' && told.some((other) => other !== one && other.resolvedModel !== undefined && other.resolvedModel === one.resolvedModel);
  const models = told.filter((one) => !twice(one)).map((one): Model => ({
    id: one.value, name: one.displayName, ...(one.description ? { about: one.description } : {}), efforts: [...(one.supportedEffortLevels ?? [])],
    ...(one.resolvedModel ? { is: one.resolvedModel } : {}), ...(one.overflow === true ? { older: true as const } : {}),
    ...(holds.has(one.value) ? { holds: holds.get(one.value)! } : {}),
  }));
  return { models, efforts: inOrder(models.map((m) => m.efforts)).map((id) => ({ id, name: nameOf(id) })) };
}

export const isPair = (v: unknown): v is Pair => {
  const { model, effort } = (v ?? {}) as Record<string, unknown>;
  return typeof model === 'string' && !!model && (effort === undefined || (typeof effort === 'string' && !!effort));
};
const thousands = (n: number) => `${Math.floor(n / 1000)}k`;
/** The program's own number, when the talk is longer than the model holds. */
export const tooSmallWords = (name: string, used: number, holds: number): string =>
  `${name} holds ${thousands(holds)}, and the talk is ${thousands(used)} long. Make the director's memory shorter first`;

/** What they chose, or why it cannot be. */
export function pairIn({ models, tooSmall }: Models, { model, effort }: { model?: unknown; effort?: unknown }, used = 0): Pair | { no: string } {
  if (!models.length) return { no: 'Claude Code could not be asked which models there are' };
  const row = models.find((m) => m.id === model);
  if (!row) return { no: 'there is no such model' };
  if (row.efforts.length ? !row.efforts.includes(effort as string) : effort !== undefined) return { no: `${row.name} does not have that effort` };
  if (tooSmall.includes(row.id)) return { no: tooSmallWords(row.name, used, row.holds ?? 0) };
  return { model: row.id, ...(row.efforts.length ? { effort: effort as string } : {}) };
}
