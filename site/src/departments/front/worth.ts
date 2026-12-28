/** The order of what a department can do: what the patron praised first, then what can be looked at. Pure. */
import type { Skill } from '../../../server/departments/shapes.ts';

const MARKS = ['refused', 'mixed', 'liked', 'loved'];
const worth = (s: Skill): number => (s.grade ? MARKS.indexOf(s.grade) : s.words ? 3 : 1) + (s.picture ? 10 : 0);
export const byWorth = (all: Skill[]): Skill[] => [...all].sort((a, b) => worth(b) - worth(a));
