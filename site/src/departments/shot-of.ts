import type { Shot } from '../../shared/effort.ts';
import type { Media } from '../../shared/types.ts';
import type { Pic } from '../../server/departments/shapes.ts';
import { kindOfPath } from '../shot/kind.ts';

export const shotOf = ({ path, mtime }: Pic): Shot => ({ path, mtime, kind: kindOfPath(path) });
export const mediaOfPic = (pic: Pic): Media => ({ ...shotOf(pic), size: 0 });
