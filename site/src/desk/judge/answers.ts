/** The four marks as answers of the bar. */
import { GRADES } from '../../deck/Grades.tsx';
import type { Answer } from './AnswerBar.tsx';

export const markAnswers = (): Answer[] => GRADES.map(([key, label, icon]) => ({ key, label, icon, title: label, grade: key }));
