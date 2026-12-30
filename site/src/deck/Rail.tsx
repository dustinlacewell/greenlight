/** Beside the film that fills the screen: the way back and, where there is something to judge, the four marks. Nothing lies over the film. */
import type { ReactNode } from 'react';
import type { Grade } from '../../../core/formats/verdicts.ts';
import { GRADES } from './Grades.tsx';
import { Icon } from './icons.tsx';

export interface Wide {
  grade?: Grade;
  /** without it there is nothing to judge there: the film and the way back */
  onGrade?: (grade: Grade) => void;
  /** films in a row: one back, one on */
  skip?: { onBack: () => void; onNext: () => void };
}

/** `children`: what else acts on this film. */
export function Rail({ wide, onClose, children }: { wide: Wide; onClose: () => void; children?: ReactNode }) {
  return (
    <nav className="rail" aria-label="Verdict">
      <button className="shut" aria-label="Close" onClick={onClose}><Icon name="no" size={24} /><span>Close</span></button>
      {children}
      {wide.onGrade && GRADES.map(([grade, name, icon]) => (
        <button key={grade} className={`mark v-${grade}${wide.grade === grade ? ' on' : ''}`} aria-pressed={wide.grade === grade} onClick={() => wide.onGrade!(grade)}>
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
