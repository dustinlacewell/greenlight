/** File and folder names said as plain words. Pure. */
import { plainName as nameOf } from '../../../core/formats/way.ts';
import { short } from '../../shared/folders.ts';

/** "0658-outline_of-it.md" is "Outline of it". */
export const plainName = (file: string): string => nameOf(file.replace(/\.[a-z0-9]+$/i, ''));

/** A folder as the patron would say it: "areas/harbour/first-boat/light" is "Harbour · First boat · Light". */
export const plainPlace = (path: string): string =>
  short(path).replace(/^(areas|departments|stock)\//, '').split('/').map(plainName).join(' · ');
