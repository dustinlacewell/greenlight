/** One line of work toward a thing: its drafts by the clock, what was said against them, and what came of it. */
import { DIR } from '../../shared/folders.ts';
import { reviews, type Review } from '../model/made-words.ts';
import { spread } from '../model/made-sheet.ts';
import { hourOf, moment } from '../model/made-talks.ts';
import type { MadeFrame, MadePic, MadeSaid, MadeStep, MadeStrand, MadeTalkAt } from '../model/made-types.ts';
import type { TalkRow } from '../model/studio-talks.ts';
import type { StudioTurn } from '../../shared/studio-types.ts';
import { read } from './studio-disk.ts';
import { front } from './studio-parse.ts';
import { pageTurns } from '../../../core/formats/record.ts';
import { size, stillIfKnown, stills } from './made-disk.ts';
import { recordOf } from '../../../core/production.ts';

export const talkPath = (row: TalkRow): string => recordOf({ paths: DIR }, row.page);
export const talkTurns = (root: string, row: TalkRow): StudioTurn[] => pageTurns(front(read(root, talkPath(row)) ?? '').body);

export type Dated = Review & { at: number; talk: MadeTalkAt };
export const dated = (root: string, rows: TalkRow[]): Dated[] => rows.flatMap((row) => reviews(talkTurns(root, row))
  .map((r) => ({ ...r, at: moment(row.start, r.hour), talk: { path: talkPath(row), hour: r.hour } }))).sort((a, b) => a.at - b.at);

/** A draft: a picture wide enough to be looked at. It is cut into its stills only when one of them is shown. */
export interface Draft { pic: MadePic }
const WIDE = 600;
const MINUTE = 60_000;

export const drafts = (root: string, pics: MadePic[]): Draft[] =>
  pics.filter((p) => !p.film && !p.sound && (size(root, p.path)?.w ?? WIDE) >= WIDE).map((pic) => ({ pic }));

export const cellsOf = async (root: string, d: Draft): Promise<MadePic[]> => (await stills(root, d.pic)).rows.flat();
export const middle = async (root: string, d: Draft): Promise<MadePic> => {
  const cells = await cellsOf(root, d);
  return cells[Math.floor(cells.length / 2)];
};
const shown = async (root: string, d: Draft) => ({ hour: hourOf(d.pic.mtime), pics: spread(await cellsOf(root, d), 4) });
const said = ({ hour, points, yours, talk }: Dated): MadeSaid => ({ hour, points: points.slice(0, 4), yours, talk });

/** The newest objection that a picture came after; else the newest of all. */
async function stepOf(root: string, all: Draft[], against: Dated[]): Promise<{ step: MadeStep; before: Draft; after?: Draft } | undefined> {
  const sides = against.map((r) => ({
    r,
    before: all.filter((d) => d.pic.mtime < r.at + MINUTE).at(-1),
    after: all.filter((d) => d.pic.mtime >= r.at + MINUTE).at(-1),
  })).filter((s) => s.before);
  const at = sides.filter((s) => s.after).at(-1) ?? sides.at(-1);
  if (!at) return;
  const [before, after] = await Promise.all([shown(root, at.before!), at.after && shown(root, at.after)]);
  return { before: at.before!, after: at.after, step: { before, said: said(at.r), after } };
}

const MOST = 18;

export async function strand(root: string, id: string, name: string, all: Draft[], against: Dated[], talk?: MadeTalkAt,
  sub?: string): Promise<MadeStrand> {
  const now = await stepOf(root, all, against);
  const marks = new Map<Draft, MadeTalkAt>();
  for (const r of against) {
    const d = all.filter((x) => x.pic.mtime < r.at + MINUTE).at(-1);
    if (d) marks.set(d, r.talk);
  }
  const held = all.filter((d) => d === now?.before || d === now?.after || marks.has(d));
  const rest = spread(all.filter((d) => !held.includes(d)), Math.max(2, MOST - held.length));
  const chosen = all.filter((d) => held.includes(d) || rest.includes(d));
  // The small drafts need not be exact at first: nobody waits for them.
  const strip: MadeFrame[] = chosen.map((d) => ({
    pic: stillIfKnown(root, d.pic, (cells) => cells[Math.floor(cells.length / 2)]), hour: hourOf(d.pic.mtime),
    on: d === now?.before || d === now?.after || undefined, talkAfter: marks.get(d),
  }));
  return { id, name, sub, strip, step: now?.step, talk };
}
