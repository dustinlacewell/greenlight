/** A technique as something one can look at: its pictures and where they were used, and its short words. */
import { DIR, long, short } from '../../shared/folders.ts';
import { placesIn } from '../read/history.ts';
import { list, mtime, read } from '../read/studio-disk.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { deptOf } from './house.ts';
import { craftWords } from './craft-words.ts';
import { keeper } from './keep.ts';
import { leavesOf } from './leaves.ts';
import { mentions } from './links.ts';
import { linksOf } from './said.ts';
import { skillsIn } from './showing.ts';
import type { Craft, Pic } from './shapes.ts';
import { headOf } from './words.ts';

const pic = (root: string, path: string): Pic => ({ path, mtime: mtime(root, path) });

/** The pictures and films a page names, in its order; of a tool it names, the proof. */
function picturesIn(root: string, path: string): Pic[] {
  const text = headOf(read(root, path) ?? '', path).text;
  const named = Object.values(linksOf(root, text, path)).filter((t) => t.kind === 'picture' && kindOf(t.path) !== 'audio').map((t) => t.path);
  const proofs = mentions(text).flatMap((m) => { const at = /^stock\/[\w-]+\/[\w-]+/.exec(short(m))?.[0]; return at && list(root, long(at)).files.includes('proof.png') ? [`${long(at)}/proof.png`] : []; });
  return [...new Set([...named, ...proofs])].map((p) => pic(root, p));
}

const faces = keeper<Map<string, Pic>>(60_000);
/** The first picture of each technique of a department, by its page. */
export const facesOf = (root: string, id: string) => faces(`${root}|${id}`, async () => new Map((await leavesOf(root, `${DIR.departments}/${id}/techniques`)).flatMap((l) => {
  const picture = picturesIn(root, l.path)[0];
  return picture ? [[l.path, picture] as const] : [];
})));

export async function craftOf(root: string, path: string): Promise<Craft | undefined> {
  const id = /^departments\/([\w-]+)\/techniques\//.exec(short(path))?.[1];
  const d = id && deptOf(root, id);
  if (!d) return;
  const places = placesIn(root);
  const pictures = picturesIn(root, path).map((p) => {
    const at = places.named(places.ofPath(p.path)).findLast((x) => x.scene && x.to);
    return { ...p, ...(at ? { shot: { name: at.name, to: at.to! } } : {}) };
  });
  const skill = (await skillsIn(root, d)).find((s) => s.at === path);
  return { pictures, ...craftWords(headOf(read(root, path) ?? '', path).text), ...(skill?.grade ? { grade: skill.grade } : {}), ...(skill?.words ? { words: skill.words } : {}) };
}
