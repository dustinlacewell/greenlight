/** The marks on a card of options: what each one wears, what a tap does, where to go next, what is sent. Pure. */
import type { Choice, Grade } from '../../shared/types.ts';

export type Options = Choice['options'];
/** the marks tapped on this card, by the number of the option */
export type Marks = Partial<Record<number, Grade>>;

/** What an option wears: the mark tapped here, else a verdict it has already. */
export const worn = (options: Options, marks: Marks): (Grade | undefined)[] => options.map((o) => marks[o.n] ?? o.media.grade);

/** A tap on a mark that was set here takes it off; any other mark takes its place. */
export function tapped(marks: Marks, n: number, grade: Grade): Marks {
  const { [n]: was, ...rest } = marks;
  return was === grade ? rest : { ...rest, [n]: grade };
}

/** The next option after `from` that wears no mark, going round. None when all have one. */
export function nextBare(wears: (Grade | undefined)[], from: number): number | undefined {
  for (let step = 1; step < wears.length; step++) {
    const at = (from + step) % wears.length;
    if (!wears[at]) return at;
  }
}

export const countLine = (wears: (Grade | undefined)[]) => `${wears.filter(Boolean).length} of ${wears.length} marked`;

/** What the card sends: the marked ones, and the numbers of those left alone. */
export function answerOf(options: Options, marks: Marks) {
  const wears = worn(options, marks);
  return {
    marks: options.flatMap((o, i) => (wears[i] ? [{ n: o.n, file: o.media.path, grade: wears[i] }] : [])),
    left: options.filter((_, i) => !wears[i]).map((o) => o.n),
  };
}
