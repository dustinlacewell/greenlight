/** The desk's keys on a card of options: 1 to 4 are the four marks, the arrows go between the options. */
import { useEffect } from 'react';
import type { Grade } from '../../shared/types.ts';
import { GRADES } from '../deck/Grades.tsx';

export function useCardKeys(mark: (grade: Grade) => void, step: (by: number) => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const at = (e.target as HTMLElement).tagName;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(at) || e.ctrlKey || e.metaKey || e.altKey) return;
      const grade = GRADES[+e.key - 1]?.[0];
      // On a film the arrows are its own: they go through its time.
      const by = at === 'VIDEO' ? 0 : e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (grade) mark(grade);
      else if (by) { e.preventDefault(); step(by); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [mark, step]);
}
