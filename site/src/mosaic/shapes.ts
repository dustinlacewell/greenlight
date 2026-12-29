/** How wide a picture is for its height. Known once it has come; until then a good guess holds its place. */
import type { Shown } from '../../shared/embeds.ts';
import { kindOfPath } from '../shot/kind.ts';

const known = new Map<string, number>();
export const shapeOf = ({ file }: Pick<Shown, 'file'>): number => known.get(file) ?? (kindOfPath(file) === 'video' ? 2.39 : 16 / 9);

/** True where that is news, and the rows have to be arranged anew. */
export function learnShape(file: string, width: number, height: number): boolean {
  if (!width || !height) return false;
  const [before, shape] = [shapeOf({ file }), width / height];
  known.set(file, shape);
  return Math.abs(shape / before - 1) > .01;
}
