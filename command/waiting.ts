/** What still waits for the patron, what they loved, and the shots and elements of this film. */
import { HEARTS, type HeartRow } from '../core/formats/hearts.ts';
import { notes } from '../core/formats/notes.ts';
import { sent, type Sent } from '../core/formats/sent.ts';
import { readTimeline } from '../core/formats/timeline.ts';
import { verdicts, type Verdict } from '../core/formats/verdicts.ts';
import { pieces, plainName, type Piece } from '../core/formats/way.ts';
import { areaNames, at, page, pieceNames, verdictPages, wayOf, type Production } from '../core/production.ts';
import { areasInOrder, piecesOfArea } from '../core/rules/film.ts';
import { seenAsShots, type Shot } from '../core/rules/shots.ts';
import { choicesNow, waiting as waitingOf, type Seen } from '../core/rules/waiting.ts';
import { isFile, namesIn } from '../core/store/files.ts';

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
  if (isFile(at(p, p.pages.timeline))) return seenAsShots(readTimeline(page(p, p.pages.timeline)));
  return areasInOrder(page(p, p.pages.work), areaNames(p)).flatMap((area) => piecesOf(p, area).map(({ piece, name }) => ({
    id: `${area}/${piece}`, name: name || plainName(piece), where: [p.paths.areas, p.paths.output].map((home) => `${home}/${area}/${piece}`),
  })));
}

/** What the way through names, and each folder it does not name yet that holds work. */
const piecesOf = (p: Production, area: string): Piece[] =>
  piecesOfArea(pieces(page(p, wayOf(p, area))), pieceNames(p, area), p.settings.not_pieces, (folder) => namesIn(at(p, p.paths.areas, area, folder)));
