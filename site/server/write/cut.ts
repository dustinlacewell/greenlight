/**
 * The owner's order, written whole. It is refused when the file is not the one their window had read: another window, or
 * a hand, changed it since. No other program writes it.
 */
import { join } from 'node:path';
import { same, type Cut, type CutClip } from '../../shared/cut.ts';
import { pages } from '../../shared/folders.ts';
import { expand } from '../media/files.ts';
import { kindOf } from '../media/kinds.ts';
import { reader } from '../model/sources.ts';
import { bare, cutText, isCut, parseCut, stampOf } from '../read/cut.ts';
import { filmTree } from '../read/film-tree.ts';
import { readSent } from '../read/sent.ts';
import type { RawShot } from '../read/timeline.ts';
import { locked, writeWhole } from './atomic.ts';
import { Refused } from './ops.ts';

function asItIs(root: string): { cut?: Cut; stamp: string } {
  const r = reader(root);
  const text = r.text(pages.cut);
  try { return { cut: text ? parseCut(text) : undefined, stamp: stampOf(text, r.mtime(pages.cut)) }; } catch {
    throw new Refused('The order of the film is broken, so nothing was changed.');
  }
}

/** Every film that lies in the places of a shot: its takes, its tests and its pieces. */
const filmsIn = (root: string, shot: RawShot): Set<string> => new Set([...shot.where, ...(shot.pieces ?? []).flatMap((p) => p.where), ...(shot.pick ? [shot.pick] : [])]
  .flatMap((place) => expand(root, place, (name) => kindOf(name) === 'video')).map((f) => f.path));

/** What is new in it must be a shot of the film with a film of its own. What was there before may be gone by now. */
function check(root: string, was: Cut | undefined, next: Cut): void {
  const shots = new Map(filmTree(root).sections.flatMap((s) => s.scenes).flatMap((c) => c.shots.map((s) => [s.id, s])));
  const belongs = (shot: string, file: string): boolean => shots.has(shot) && filmsIn(root, shots.get(shot)!).has(file);
  const nameOf = (c: CutClip) => `${c.shot}|${c.file ?? ''}`;
  const had = new Set(was?.sections.flatMap((s) => s.clips.map(nameOf)));
  for (const clip of next.sections.flatMap((s) => s.clips).filter((c) => !had.has(nameOf(c)))) {
    if (!shots.has(clip.shot)) throw new Refused('There is no such shot in the film.');
    if (clip.file && !belongs(clip.shot, clip.file)) throw new Refused('That film does not belong to the shot.');
  }
  const chosen = Object.entries(next.stands).filter(([shot, file]) => was?.stands[shot] !== file);
  if (!chosen.length) return;
  const shown = new Set(readSent(reader(root).text(pages.sent)).items.map((s) => s.file));
  if (chosen.some(([shot, file]) => !shown.has(file) || !belongs(shot, file))) throw new Refused('Only a take that was shown can stand for its shot.');
}

/** `stamp`: the one the window had read. Answers with the new one. */
export function setCut(root: string, sent: Cut & { stamp: unknown }): { stamp: string } {
  if (!isCut(sent)) throw new Refused('That is not an order of clips.');
  const next = bare(sent);
  const path = join(root, pages.cut);
  return locked(path, () => {
    const { cut: was, stamp } = asItIs(root);
    if (stamp !== sent.stamp) throw new Refused('The film was changed in another window. This change was not saved.');
    if (was && same(was, next)) return { stamp };
    check(root, was, next);
    writeWhole(path, cutText(next));
    return { stamp: asItIs(root).stamp };
  });
}
