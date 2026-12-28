/** What we own: what they loved, every part that can be used again, and which scenes call on it. */
import { DIR, inAreas } from '../../shared/folders.ts';
import { kindOf } from '../media/kinds.ts';
import { holds, verdicts } from './made-shot.ts';
import { faceStill } from './studio-face.ts';
import { timeline } from './studio-facts.ts';
import type { Timeline } from './timeline.ts';
import { files, list, mtime, read } from './studio-disk.ts';
import { front, heading } from './studio-parse.ts';
import { plainName } from '../model/studio-words.ts';
import { callsOn, keepingOf, lovedThings, ownModules, type LovedRow, type Stocked } from './studio-loved.ts';
import type { Loved, Shelf, ShelfPart } from './studio-shapes.ts';

/** How a picture is built up: the place, what it is made of, what lights it, and on to the tools. */
const KINDS = ['place', 'matter', 'light', 'air', 'lens', 'motion', 'sound', 'tool'];
const rank = (kind: string) => (KINDS.indexOf(kind) + 1 || KINDS.length + 1);
const CODE = /\.(py|cu|cuh|h|hpp|cpp|json|sh|txt|log|ts|mts|js)$/i;

const ids = (root: string): string[] => list(root, DIR.stock).folders.sort((a, b) => rank(a) - rank(b))
  .flatMap((kind) => list(root, `${DIR.stock}/${kind}`).folders.map((name) => `${kind}/${name}`));

function proofOf(root: string, id: string): string | undefined {
  const inside = files(root, `${DIR.stock}/${id}`);
  const at = `${DIR.stock}/${id}/proof`;
  return inside.find((f) => f === `${at}.png`) ?? inside.find((f) => f === `${at}.wav`) ?? inside.find((f) => kindOf(f) === 'image');
}

/** The areas whose work calls on each part. */
function callers(root: string, parts: string[]): Map<string, Set<string>> {
  const scripts = new Map(parts.map((id) => [id, list(root, `${DIR.stock}/${id}`).files.filter((f) => f.endsWith('.py'))]));
  const modules = new Map(parts.map((id) => [id,
    ownModules(id.split('/')[1], scripts.get(id)!, parts.filter((o) => o !== id).flatMap((o) => scripts.get(o)!))]));
  const out = new Map(parts.map((id) => [id, new Set<string>()]));
  for (const file of [...files(root, DIR.areas), ...files(root, DIR.output)]) {
    if (!CODE.test(file)) continue;
    const scene = inAreas(file)?.split('/')[0];
    if (!scene) continue;
    const code = read(root, file) ?? '';
    for (const id of parts) if (!out.get(id)!.has(scene) && callsOn(code, id, modules.get(id)!)) out.get(id)!.add(scene);
  }
  return out;
}

/** The shot whose films it is among; else the scene that has it on its shelf; else the scene its verdict page is named for. */
function sceneOf(film: Timeline, row: LovedRow): string | undefined {
  const scenes = film.sections.flatMap((s) => s.scenes);
  const has = (wheres: string[]) => wheres.some((w) => holds(w, row.file));
  return (scenes.find((c) => c.shots.some((s) => has(s.where))) ?? scenes.find((c) => has(c.shelf))
    ?? scenes.find((c) => c.domain === row.page))?.id;
}

/** What it is shown by: its own frame or still where one has been made, else itself. */
function faceOf(root: string, file: string): Loved['face'] {
  const path = faceStill(root, file) ?? file;
  return { path, mtime: mtime(root, path) };
}

export function shelf(root: string): Shelf {
  const parts = ids(root);
  const used = callers(root, parts);
  const stocked: Stocked[] = parts.map((id) => ({ id, text: read(root, `${DIR.stock}/${id}/card.md`) ?? '', proven: !!proofOf(root, id) }));
  const film = timeline(root);
  // A file that is not there any more can't be shown.
  const loved: Loved[] = lovedThings(verdicts(root)).filter((r) => mtime(root, r.file)).map((r) => ({
    name: r.name, file: r.file, face: faceOf(root, r.file), scene: sceneOf(film, r), ...keepingOf(r.name, stocked),
  }));
  const owned: ShelfPart[] = parts.map((id) => {
    const card = front(read(root, `${DIR.stock}/${id}/card.md`) ?? '').body;
    const proof = proofOf(root, id);
    return {
      id, name: heading(card) ?? plainName(id.split('/')[1]), proof, mtime: proof ? mtime(root, proof) : 0,
      scenes: [...used.get(id)!].sort(),
    };
  });
  return { loved, parts: owned, scenes: film.sections.flatMap((s) => s.scenes).map((c) => ({ id: c.id, name: c.name })) };
}
