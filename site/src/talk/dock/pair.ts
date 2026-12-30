/** What the grid of models and efforts shows. Pure. */
import { samePair, type Models, type Pair } from '../../../shared/models.ts';

/** What is chosen, whether it runs yet or not. */
export const chosenIn = ({ waits, now, chosen }: Models): Pair | undefined => waits ?? now ?? chosen;

export interface Cell { effort: string; pair: Pair; /** "Opus, High" */ says: string; chosen: boolean; /** chosen, and does not run yet */ waits: boolean }
export interface GridRow { id: string; name: string; about?: string; older: boolean; chosen: boolean; /** the talk is too long for it */ small: boolean; /** one for each effort; missing where the model lacks it. One alone, over all: a model without efforts */ cells: (Cell | undefined)[]; whole?: Cell }

export function gridOf(of: Models): GridRow[] {
  const at = chosenIn(of);
  return of.models.map((m) => {
    const cell = (effort?: { id: string; name: string }): Cell => {
      const pair: Pair = effort ? { model: m.id, effort: effort.id } : { model: m.id };
      const chosen = samePair(at, pair) || (!effort && at?.model === m.id);
      return { effort: effort?.id ?? '', pair, says: effort ? `${m.name}, ${effort.name}` : m.name, chosen, waits: chosen && !!of.waits };
    };
    return {
      id: m.id, name: m.name, ...(m.about ? { about: m.about } : {}), older: !!m.older, chosen: at?.model === m.id, small: of.tooSmall.includes(m.id),
      cells: of.efforts.map((e) => (m.efforts.includes(e.id) ? cell(e) : undefined)), ...(m.efforts.length ? {} : { whole: cell() }),
    };
  });
}

/** Under the grid: when the choice holds. */
export function takesWords({ waits, takes, models }: Models): string {
  if (!models.length) return 'The models are not known yet';
  if (!waits) return takes === 'after-turn' ? 'A choice holds when this turn ends' : '';
  return takes === 'next-words' ? 'Holds with your next words' : 'Holds when this turn ends';
}

/** The lettering of the key: the pair that is chosen, or what the program tells of itself. */
export function pairWords(of: Models | undefined, told: { model?: string; effort?: string } = {}): { model: string; effort: string } {
  const at = of && chosenIn(of);
  if (!at) return { model: told.model ?? 'Model', effort: told.effort ?? '' };
  return { model: of.models.find((m) => m.id === at.model)?.name ?? told.model ?? 'Model', effort: of.efforts.find((e) => e.id === at.effort)?.name ?? '' };
}
