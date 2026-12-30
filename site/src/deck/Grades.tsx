/** The four marks, the same everywhere: loved, liked, mixed, refused. The class `v-<mark>` gives each its colour (styles/colour.css). */
import type { Grade } from '../../../core/formats/verdicts.ts';
import type { IconName } from './icons.tsx';

export const GRADES: [Grade, string, IconName][] = [['loved', 'Loved', 'heart'], ['liked', 'Liked', 'up'], ['mixed', 'Mixed', 'mix'], ['refused', 'Refused', 'no']];

/** For what stands beside a field: a press on it does not take the field away first. */
export const keepField = (e: { preventDefault: () => void }) => e.preventDefault();
