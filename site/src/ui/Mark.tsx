/** A mark is a sign and a word in the verdict's colour, the same everywhere. */
import type { Grade } from '../../../core/formats/verdicts.ts';
import { GRADES } from '../deck/Grades.tsx';
import { standingWords, type Standing } from '../desk/standing.ts';
import { Icon } from '../deck/icons.tsx';
import { AliveDot } from './AliveDot.tsx';

export function Mark({ grade, said }: { grade: Grade; said?: boolean }) {
  const [, , icon] = GRADES.find((g) => g[0] === grade)!;
  return <span className={`mark v-${grade}`}><Icon name={icon} size={14} />{said ? `you: ${grade}` : grade}</span>;
}

/** How a thing stands: their mark, or the plain words. */
export const StandingWord = ({ of }: { of: Standing }) =>
  (of.kind === 'mark' ? <Mark grade={of.grade} /> : <em className={`standing is-${of.kind}`}>{of.kind === 'making' && <AliveDot />}{standingWords(of)}</em>);
