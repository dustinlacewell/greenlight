/** The answers one can give with a press, the four marks or others in their place; the keys from 1 on are theirs too. */
import { useEffect, useRef } from 'react';
import type { Grade } from '../../../core/formats/verdicts.ts';
import { GRADES, keepField } from '../deck/Grades.tsx';
import { Icon, type IconName } from '../deck/icons.tsx';

export interface Answer { key: string; label: string; icon?: IconName; /** a mark has its own colour */ grade?: Grade; /** under the answer */ more?: string; title?: string }

export const MARKS: Answer[] = GRADES.map(([key, label, icon]) => ({ key, label, icon, grade: key }));

interface Props { answers: Answer[]; label: string; picked?: string; onPick: (key: string) => void }

export function Marks({ answers, label, picked, onPick }: Props) {
  const now = useRef({ answers, onPick });
  now.current = { answers, onPick };
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const answer = /^[1-9]$/.test(e.key) ? now.current.answers[+e.key - 1] : undefined;
      if (!answer || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || document.querySelector('.help, .opened, .keys')) return;
      e.preventDefault();
      now.current.onPick(answer.key);
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);
  return (
    <div className={`sp-marks${answers.some((a) => a.icon) ? '' : ' in-words'}`} role="radiogroup" aria-label={label} onPointerDown={keepField}>
      {answers.map(({ key, label: name, icon, grade, more, title }) => (
        <button key={key} type="button" role="radio" className={grade && `v-${grade}`} title={title} aria-checked={picked === key} onClick={() => onPick(key)}>
          {icon && <Icon name={icon} size={21} />}{more ? <span>{name}<small>{more}</small></span> : name}
        </button>
      ))}
    </div>
  );
}
