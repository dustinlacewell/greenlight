/** Pages of a production that are read together, by the command and by what its peers see. */
import { HAND_IN, type HandIn } from './formats/hand-ins.ts';
import { verdicts, type Verdict } from './formats/verdicts.ts';
import { at, page, verdictPages, type Production } from './production.ts';
import { changelog, type Entry } from './rules/changelog.ts';
import { matching } from './store/files.ts';

/** Each page newest first. */
export const allVerdicts = (p: Production): Verdict[] => verdictPages(p).flatMap((v) => verdicts(page(p, v.page)));
/** Oldest first. */
export const handIns = (p: Production): HandIn[] => matching(at(p, p.pages.handIns), '*.json').map((file) => HAND_IN.parse(page(p, `${p.pages.handIns}/${file}`)));
/** What got better, from the hand-ins. */
export const entries = (p: Production): Entry[] => changelog(handIns(p), p.paths);
