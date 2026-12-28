/** File and folder names said as plain words. Pure. */
import { short } from '../../shared/folders.ts';

/** "0658-outline_of-it.md" is "Outline of it". */
export function plainName(file: string): string {
  const bare = file.replace(/\.[a-z0-9]+$/i, '');
  const words = bare.replace(/^[\d-]+(?=[-_ ])/, '').replace(/[-_]+/g, ' ').trim() || bare;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A folder as the patron would say it: "areas/harbour/first-boat/light" is "Harbour · First boat · Light". */
export const plainPlace = (path: string): string =>
  short(path).replace(/^(areas|departments|stock)\//, '').split('/').map(plainName).join(' · ');
