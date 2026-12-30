/** The very picture they point at in a film: the director reads pictures, not films. */
import { relative } from 'node:path';
import type { Point } from '../../shared/director.ts';
import { inside } from '../base/inside.ts';
import type { Frames } from '../media/frame.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import type { Sounds } from '../media/sound.ts';

export type MomentOf = (point: Point) => Promise<string | undefined>;

export const momentOf = (root: string, frames: Frames, sounds: Sounds): MomentOf => async ({ file, second }) => {
  const full = file && kindOf(file) === 'video' && second !== undefined ? inside(root, file) : undefined;
  if (!full) return undefined;
  const picture = await frames.at(full, second!, await sounds.info(full));
  return picture && relative(root, picture).replaceAll('\\', '/');
};
