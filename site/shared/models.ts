/**
 * The director's model and effort: a grid with the models down and the efforts across. Every row and column comes from
 * Claude Code itself.
 *
 *   GET  /api/director/models                                  -> Models
 *   POST /api/director/model   { model: id, effort?: id }      -> Models   (`effort` left out for a model that has none)
 *
 * No for an answer is 400 { error: "a plain sentence" }. What changes later comes with the talk's own news: hand each new
 * `standing` to `modelsWith`, and nothing has to be fetched again.
 */
import type { Standing } from './director.ts';

/** `id`: as Claude Code calls it. `name`: short, for the head of a column. */
export interface Effort { id: string; name: string }
export interface Model {
  id: string;
  name: string;
  about?: string;
  /** which of the columns it has; empty: it has no effort to choose */
  efforts: string[];
  /** the full name, as `Size.model` tells it */
  is?: string;
  /** an earlier one, which Claude Code itself puts beneath the others */
  older?: true;
  /** the talk may grow to so many tokens with it before it is made shorter; missing where it is not known */
  holds?: number;
}
/** One cell of the grid. */
export interface Pair { model: string; effort?: string }

/** When a choice made at this moment takes hold: at once, at the end of the turn that runs, or with the next words to a director who sleeps. */
export type Takes = 'now' | 'after-turn' | 'next-words';

export interface Models {
  /** in the order Claude Code gives them; empty while it could not be asked */
  models: Model[];
  /** in order, least first */
  efforts: Effort[];
  /** what runs; missing while the director sleeps, or where it is not in the grid */
  now?: Pair;
  /** what was chosen and does not run yet */
  waits?: Pair;
  /** what was chosen last, also where it runs already; missing: nobody ever chose */
  chosen?: Pair;
  takes: Takes;
  /** models that cannot hold the talk as long as it is now: choosing one is refused until its memory is made shorter */
  tooSmall: string[];
}

/** What the director's program tells of it, as part of `Standing`. */
export interface ModelNews { chosen?: Pair; waits?: Pair }

/** "claude-x-1[1m]" is the same model with a larger window. */
const bare = (name: string): string => name.replace(/\[[^\]]*\]$/, '');
export const samePair = (a: Pair | undefined, b: Pair | undefined): boolean => a?.model === b?.model && a?.effort === b?.effort;

/** Of the models that run under this full name; the first where there are several. Pure. */
export const modelNamed = (models: Model[], name: string | undefined): Model | undefined =>
  (name === undefined ? undefined : models.find((m) => bare(m.is ?? m.id) === bare(name)));

/** The same grid as things stand now. Pure. */
export function modelsWith({ models, efforts, chosen: before }: Pick<Models, 'models' | 'efforts' | 'chosen'>, { state, size, model }: Pick<Standing, 'state' | 'size' | 'model'>): Models {
  const runs = state === 'asleep' ? undefined : modelNamed(models, size?.model);
  const now = runs && { model: runs.id, ...(size?.effort ? { effort: size.effort } : {}) };
  const chosen = model?.chosen ?? before;
  const waits = state === 'asleep' ? chosen : model?.waits;
  return {
    models, efforts, takes: state === 'asleep' ? 'next-words' : state === 'working' ? 'after-turn' : 'now',
    tooSmall: size ? models.filter((m) => m.holds !== undefined && m !== runs && size.used >= m.holds).map((m) => m.id) : [],
    ...(now ? { now } : {}), ...(waits ? { waits } : {}), ...(chosen ? { chosen } : {}),
  };
}
