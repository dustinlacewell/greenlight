/** A work that was made in parts, or by one hand: each maker's line, its pictures and objections in turn by the clock. */
import { long, outputOf } from '../../shared/folders.ts';
import { cap, first } from '../model/made-words.ts';
import { spread } from '../model/made-sheet.ts';
import { after, hourOf, moment, parts, type Part } from '../model/made-talks.ts';
import type { MadeItem, MadeLane, MadePic } from '../model/made-types.ts';
import { dirs, media } from './made-disk.ts';
import { dated, drafts, middle, strand, talkPath, talkTurns, type Draft } from './made-strand.ts';

const LAST_PICTURE = 10 * 60_000;

/** Every folder of a piece, by its short name. */
export function foldersOf(root: string, work: string, depth = 3): string[] {
  const own = `areas/${work}`;
  return [own, ...(depth ? dirs(root, long(own)).flatMap((d) => foldersOf(root, `${work}/${d}`, depth - 1)) : [])];
}

/** A maker who works in the work's own folder has the pictures of their hours; one with a folder of their own has all of it. */
function mediaOf(root: string, work: string, part: Part): MadePic[] {
  const all = media(root, outputOf(part.folder));
  if (part.folder !== `areas/${work}`) return all;
  const spans = part.talks.map((t) => [moment(t.start, t.start.slice(11, 16)), moment(t.start, t.last.slice(11, 16)) + LAST_PICTURE]);
  return all.filter((p) => spans.some(([a, b]) => p.mtime >= a && p.mtime <= b));
}

/** Three pictures: those a director named, else spread over the whole; then films, then sounds, where there is no picture. */
async function large(root: string, part: Part, all: Draft[], rest: MadePic[]): Promise<{ hour: string; pics: MadePic[] }[]> {
  const spoken = part.talks.flatMap((t) => talkTurns(root, t).filter((x) => x.who === 'director').map((x) => x.text)).join('\n');
  const named = all.filter((d) => spoken.includes(d.pic.path.slice(d.pic.path.lastIndexOf('/') + 1)));
  const chosen = spread(named.length > 1 ? named : all, 3);
  if (chosen.length) return Promise.all(chosen.map(async (d) => ({ hour: hourOf(d.pic.mtime), pics: [await middle(root, d)] })));
  return spread(rest, 3).map((p) => ({ hour: hourOf(p.mtime), pics: [p] }));
}

/** Between two pictures stands what was said between them. */
function items(root: string, part: Part, pics: { hour: string; pics: MadePic[] }[]): MadeItem[] {
  const said = part.talks.flatMap((row) => talkTurns(root, row).slice(1).filter((t) => t.who === 'director').map((t) => {
    const points = /^\d+\. (.+)$/m.exec(t.text)?.[1];
    return { at: moment(row.start, t.hour), hour: t.hour, words: first(points ?? t.text), talk: { path: talkPath(row), hour: t.hour } };
  })).sort((a, b) => a.at - b.at);
  const taken = new Set<number>();
  return pics.flatMap((p, i): MadeItem[] => {
    const next = pics[i + 1];
    const until = next ? next.pics[0].mtime : Infinity;
    const at = said.findIndex((s, k) => !taken.has(k) && s.words && s.at + 60_000 >= p.pics[0].mtime && s.at <= until);
    const picture: MadeItem = { kind: 'pics', ...p };
    if (at < 0) return [picture];
    taken.add(at);
    const { hour, words, talk } = said[at];
    return [picture, { kind: 'said', hour, words, talk }];
  });
}

export async function lanes(root: string, work: string, makers: Part['talks']): Promise<MadeLane[]> {
  return Promise.all(parts(makers, work, foldersOf(root, work)).map(async (part): Promise<MadeLane> => {
    const all = mediaOf(root, work, part);
    const pictures = drafts(root, all);
    const films = all.filter((p) => p.film);
    const talk = part.talks[0];
    return {
      ...await strand(root, part.folder, cap(after(talk.title)), pictures, dated(root, part.talks), { path: talkPath(talk) }),
      items: items(root, part, await large(root, part, pictures, films.length ? films : all.filter((p) => p.sound))),
    };
  }));
}
