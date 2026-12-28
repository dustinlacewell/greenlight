/** The four marks, the same everywhere: loved, liked, mixed, refused. The class `v-<mark>` gives each its colour (styles/colour.css). */
import type { Grade } from '../../shared/types.ts';
import { Icon, type IconName } from './icons.tsx';

export const GRADES: [Grade, string, IconName][] = [['loved', 'Loved', 'heart'], ['liked', 'Liked', 'up'], ['mixed', 'Mixed', 'mix'], ['refused', 'Refused', 'no']];

/** For what stands beside a field: a press on it does not take the field away first. */
export const keepField = (e: { preventDefault: () => void }) => e.preventDefault();

interface Props {
  /** the mark the thing wears, where the buttons show it */
  on?: Grade;
  onGrade: (grade: Grade) => void;
  label?: string;
}

export function Grades({ on, onGrade, label = 'Verdict' }: Props) {
  return (
    // The field they type in keeps the keyboard until the tap is taken: the marks must not move from under the thumb.
    <div className="answers" role="group" aria-label={label} onPointerDown={keepField}>
      {GRADES.map(([grade, name, icon]) => (
        <button key={grade} className={`btn v-${grade}${on === grade ? ' on' : ''}`} aria-pressed={on === grade} onClick={() => onGrade(grade)}>
          <Icon name={icon} size={26} /><span>{name}</span>
        </button>
      ))}
    </div>
  );
}
