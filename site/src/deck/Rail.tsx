/** Beside the film that fills the screen: the way back and, where there is something to judge, the four marks. Nothing lies over the film. */
import type { ReactNode } from 'react';
import type { Grade } from '../../shared/types.ts';
import { GRADES } from './Grades.tsx';
import { Icon } from './icons.tsx';

export interface Wide {
  grade?: Grade;
  /** without it there is nothing to judge there: the film and the way back */
  onGrade?: (grade: Grade) => void;
  /** the film stays up after a mark: the next option of a choice takes its place */
  stays?: boolean;
  /** which option of a choice this is, and the way to the next */
  place?: { label: string; onNext: () => void };
  /** films in a row: one back, one on */
  skip?: { onBack: () => void; onNext: () => void };
}

/** `children`: what else acts on this film. */
export function Rail({ wide, onClose, children }: { wide: Wide; onClose: () => void; children?: ReactNode }) {
  const mark = (grade: Grade) => {
    if (!wide.stays) onClose();
    wide.onGrade!(grade);
  };
  return (
    <nav className="rail" aria-label="Verdict">
      <button className="shut" aria-label="Close" onClick={onClose}><Icon name="no" size={24} /><span>Close</span></button>
      {wide.place && <button className="place" aria-label="Next option" onClick={wide.place.onNext}>{wide.place.label} ›</button>}
      {children}
      {wide.onGrade && GRADES.map(([grade, name, icon]) => (
        <button key={grade} className={`mark v-${grade}${wide.grade === grade ? ' on' : ''}`} aria-pressed={wide.grade === grade} onClick={() => mark(grade)}>
          <Icon name={icon} size={24} /><span>{name}</span>
        </button>
      ))}
      {wide.skip && (
        <div className="skips">
          <button aria-label="Back" onClick={wide.skip.onBack}>‹‹</button>
          <button aria-label="Skip" onClick={wide.skip.onNext}>››</button>
        </div>
      )}
    </nav>
  );
}
