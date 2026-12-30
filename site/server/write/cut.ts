/**
 * The owner's order, written whole. It is refused when the file is not the one their window had read: another window, or
 * a hand, changed it since. No other program writes it.
 */
import { join } from 'node:path';
import { same, type Cut } from '../../shared/cut.ts';
import { pages } from '../../shared/folders.ts';
import { expand } from '../media/files.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { reader } from '../read/reader.ts';
import { bare, cutText, isCut, parseCut, stampOf } from '../read/cut.ts';
import { filmTree } from '../read/film-tree.ts';
import { readSent } from '../read/sent.ts';
import { shotsOf, versionedOf, type RawElement, type RawShot } from '../../../core/formats/timeline.ts';
import { standsAs } from '../../shared/takes.ts';
import { changePage, type Format } from '../../../core/store/page.ts';
import { Refused } from '../../../core/refused.ts';

/** The order, and the text it was read from: the window's stamp is made of that. */
const CUT: Format<{ text: string; cut?: Cut }> = {
  parse: (text) => {
    try { return { text, cut: text ? parseCut(text) : undefined }; } catch {
      throw new Refused('The order of the film is broken, so nothing was changed.');
    }
  },
  print: (page) => cutText(page.cut!),
};

/** Every file in the places of a shot or an element that it may stand as: its versions, its tests and its pieces. */
function filesIn(root: string, thing: RawShot | RawElement): Set<string> {
  const kinds = standsAs(thing);
  const places = [...thing.where, ...('pieces' in thing ? thing.pieces ?? [] : []).flatMap((p) => p.where), ...(thing.pick ? [thing.pick] : [])];
  return new Set(places.flatMap((place) => expand(root, place, (name) => kinds.includes(kindOf(name)!))).map((f) => f.path));
}

/** A new clip must be a shot of the film; a new current version, of a shot or an element and its own. What was there before may be gone by now. */
function check(root: string, was: Cut | undefined, next: Cut): void {
  const tree = filmTree(root);
  const shots = new Set(shotsOf(tree).map((s) => s.id));
  const made = new Map(versionedOf(tree).map((s) => [s.id, s]));
  const belongs = (id: string, file: string): boolean => made.has(id) && filesIn(root, made.get(id)!).has(file);
  const had = new Set(was?.scenes.flatMap((s) => s.clips.map((c) => c.shot)));
  for (const clip of next.scenes.flatMap((s) => s.clips).filter((c) => !had.has(c.shot))) {
    if (!shots.has(clip.shot)) throw new Refused('There is no such shot in the film.');
  }
  const chosen = Object.entries(next.stands).filter(([shot, file]) => was?.stands[shot] !== file);
  if (!chosen.length) return;
  const shown = new Set(readSent(reader(root).text(pages.sent)).items.map((s) => s.file));
  if (chosen.some(([shot, file]) => !shown.has(file) || !belongs(shot, file))) throw new Refused('Only a version that was shown can be the current one of its shot or element.');
}

/** `stamp`: the one the window had read. Answers with the new one. */
export async function setCut(root: string, sent: Cut & { stamp: unknown }): Promise<{ stamp: string }> {
  if (!isCut(sent)) throw new Refused('That is not an order of shots.');
  const next = bare(sent);
  const stampNow = (text: string) => stampOf(text, reader(root).mtime(pages.cut));
  let unchanged: string | undefined;
  await changePage(join(root, pages.cut), CUT, (page) => {
    const stamp = stampNow(page.text);
    if (stamp !== sent.stamp) throw new Refused('The film was changed in another window. This change was not saved.');
    if (page.cut && same(page.cut, next)) { unchanged = stamp; return page; }
    check(root, page.cut, next);
    return { text: '', cut: next };
  });
  return { stamp: unchanged ?? stampNow(cutText(next)) };
}
