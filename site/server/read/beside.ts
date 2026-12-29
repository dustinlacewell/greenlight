/** Folders a production may have beside its areas and their output (extras.ts). One that lies inside those is looked through with them. */
import { DIR, isIn, olderFolders } from '../../shared/folders.ts';
import { production } from '../production.ts';

const apart = (at: string): boolean => ![DIR.areas, DIR.output].some((home) => isIn(at, home));

export const dailiesBeside = (): string[] => [production.extras.dailies ?? []].flat().filter(apart);
export const olderBeside = (): string[] => olderFolders().filter(apart);
