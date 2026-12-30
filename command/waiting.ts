/** What still waits for the patron, what they loved, and the shots of this film. */
import { HEARTS, type HeartRow } from '../core/formats/hearts.ts';
import { notes } from '../core/formats/notes.ts';
import { sent, type Sent } from '../core/formats/sent.ts';
import { readTimeline, shotsOf } from '../core/formats/timeline.ts';
import { byName } from '../core/formats/text.ts';
import { verdicts, type Verdict } from '../core/formats/verdicts.ts';
import { areaOrder, pieces, plainName } from '../core/formats/way.ts';
import { at, page, verdictPages, wayOf, type Production } from '../core/production.ts';
import type { Shot } from '../core/rules/shots.ts';
import { choicesNow, waiting as waitingOf, type Seen } from '../core/rules/waiting.ts';
import { isFile, isFolder, namesIn } from '../core/store/files.ts';

export const hearts = (p: Production): HeartRow[] => HEARTS.parse(page(p, p.pages.hearts));
/** Each page newest first. */
export const allVerdicts = (p: Production): Verdict[] => verdictPages(p).flatMap((v) => verdicts(page(p, v.page)));

/** The pages the rule reads. */
const seen = (p: Production): Seen => ({
  shots: shots(p), sent: sent(page(p, p.pages.sent)), verdicts: allVerdicts(p), loved: new Set(hearts(p).map((h) => h.hash)), notes: notes(page(p, p.pages.notes)),
});
const there = (p: Production) => (file: string): boolean => isFile(at(p, file));

/** The showings that wait for their word, newest first. */
export const waiting = (p: Production): Sent[] => waitingOf(seen(p), there(p));
/** The shots whose newest choice is over. */
export const answeredShots = (p: Production): string[] => choicesNow(seen(p), there(p)).filter((c) => !c.isOpen).map((c) => c.shot);

/** From the pages that name them: a timeline.json, or else the pieces of the areas. */
export function shots(p: Production): Shot[] {
  if (isFile(at(p, p.pages.timeline))) return shotsOf(readTimeline(page(p, p.pages.timeline)));
  return areasInOrder(p).flatMap((area) => piecesOf(p, area).map(({ piece, name }) => ({
    id: `${area}/${piece}`, name: name || plainName(piece), where: [p.paths.areas, p.paths.output].map((home) => `${home}/${area}/${piece}`),
  })));
}

/** The folders of the areas, in the order of the film; those it does not name come after. */
function areasInOrder(p: Production): string[] {
  const home = at(p, p.paths.areas);
  const all = namesIn(home).filter((name) => isFolder(at(p, p.paths.areas, name))).sort(byName);
  return [...new Set([...areaOrder(page(p, p.pages.work)).map((a) => a.area).filter((a) => all.includes(a)), ...all])];
}
/** What the way through names, and each folder it does not name yet that holds work. */
function piecesOf(p: Production, area: string): { piece: string; name: string }[] {
  const listed = pieces(page(p, wayOf(p, area))).map(({ piece, name }) => ({ piece, name }));
  const more = namesIn(at(p, p.paths.areas, area)).filter((name) => !listed.some((l) => l.piece === name))
    .filter((name) => isFile(at(p, p.paths.areas, area, name, 'idea.md')) || isFolder(at(p, p.paths.areas, area, name, 'room')));
  return [...listed, ...more.sort(byName).map((piece) => ({ piece, name: '' }))];
}
