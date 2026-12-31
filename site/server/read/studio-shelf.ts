/** What we own: every part that can be used again, and which scenes call on it. */
import { DIR, inAreas } from '../../shared/folders.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { timeline } from './studio-facts.ts';
import { files, list, mtime, read } from './studio-disk.ts';
import { front, heading } from './studio-parse.ts';
import { plainName } from '../model/studio-words.ts';
import { callsOn, ownModules } from './studio-calls.ts';
import type { Shelf, ShelfPart } from './studio-shapes.ts';
import { stockCardOf } from '../../../core/production.ts';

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

export function shelf(root: string): Shelf {
  const parts = ids(root);
  const used = callers(root, parts);
  const owned: ShelfPart[] = parts.map((id) => {
    const card = front(read(root, stockCardOf({ paths: DIR }, id)) ?? '').body;
    const proof = proofOf(root, id);
    return {
      id, name: heading(card) ?? plainName(id.split('/')[1]), proof, mtime: proof ? mtime(root, proof) : 0,
      scenes: [...used.get(id)!].sort(),
    };
  });
  return { parts: owned, scenes: timeline(root).sections.flatMap((s) => s.scenes).map((c) => ({ id: c.id, name: c.name })) };
}
