/** The sign of a department by what its trade is. One that is not known here has none, and shows the first letters of its name. Pure. */
import type { IconName } from '../deck/icons.tsx';

const SIGNS: Record<string, IconName> = {
  camera: 'camera', cathedral: 'arch', architecture: 'arch', place: 'arch', direction: 'aim', finish: 'strip', edit: 'strip', judgement: 'scales', critique: 'scales',
  'light-and-air': 'sun', light: 'sun', matter: 'cube', motion: 'flow', production: 'queue', rendering: 'ball', science: 'flask', research: 'flask', sound: 'sound', music: 'sound',
};
export const signOf = (id: string | undefined): IconName | undefined => (id === undefined ? undefined : SIGNS[id]);
/** "light-and-air" is "Light and air" until its own name is known */
export const nameFrom = (id: string): string => `${id[0]?.toUpperCase() ?? ''}${id.slice(1).replaceAll('-', ' ')}`;
export const lettersOf = (name: string): string => name.slice(0, 2);
