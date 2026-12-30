/** Which folders are areas and pieces of the film, and in what order (docs/formats/areas-and-pieces.md). Pure. */
import { areaOrder, type Piece } from '../formats/way.ts';

/** A folder whose name begins with a dot or a line is nobody's place. */
export const isPlace = (folder: string): boolean => !/^[._]/.test(folder);
/** A folder of an area that may be a piece: not its room, and none that greenlight.json names in `not_pieces`. */
export const mayBePiece = (folder: string, notPieces: readonly string[]): boolean => isPlace(folder) && folder !== 'room' && !notPieces.includes(folder);

/** The folders of the areas: those that the work names, in its order, and then the others. */
export const areasInOrder = (theWork: string, folders: readonly string[]): string[] =>
  [...new Set([...areaOrder(theWork).map((a) => a.area).filter((a) => folders.includes(a)), ...folders])].filter(isPlace);

/**
 * The pieces of one area: those its way through names, and then each folder it does not name yet that holds work.
 * `inside`: what lies in one of its folders, by name.
 */
export function piecesOfArea(listed: readonly Piece[], folders: readonly string[], notPieces: readonly string[], inside: (folder: string) => readonly string[]): Piece[] {
  const known = new Set(listed.map((p) => p.piece));
  const holdsWork = (names: readonly string[]) => names.includes('idea.md') || names.includes('room');
  const more = folders.filter((f) => !known.has(f) && mayBePiece(f, notPieces) && holdsWork(inside(f)));
  return [...listed, ...more.map((piece): Piece => ({ piece, name: '', seconds: 0, state: 'planned', happens: '' }))];
}
