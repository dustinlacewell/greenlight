import { production } from '../production.ts';
import { filesOf } from '../../shared/cut.ts';
import type { State } from '../../shared/types.ts';
import type { HashOf } from '../media/hash.ts';
import type { LengthOf } from '../media/lengths.ts';
import { effortsIn } from '../read/efforts-now.ts';
import { readBell } from '../read/bell.ts';
import { directorLines } from '../read/director.ts';
import { talkFile } from '../../shared/folders.ts';
import { feedPages, readFeeds } from '../read/feeds.ts';
import { filmTree } from '../read/film-tree.ts';
import { asks } from './asks.ts';
import { choicesNow } from '../../../core/rules/waiting.ts';
import { waiting } from './day.ts';
import { choices, elements, film } from './film.ts';
import { cut } from './cut.ts';
import { hearts } from './hearts.ts';
import { elementsAbout, link } from './link.ts';
import { references } from './references.ts';
import { reader } from '../read/reader.ts';
import { sources } from './sources.ts';
import { talk } from './talk.ts';
import { uploads } from './youtube.ts';

/** `lengthOf`: how long a film is, `hashOf`: how a file looks now, both as far as they are known. */
export function assemble(root: string, now = new Date(), lengthOf: LengthOf = () => undefined, hashOf: HashOf = () => undefined): State {
  const r = reader(root);
  const src = sources(r, filmTree(root), now);
  const order = cut(r, src.timeline.sections.flatMap((s) => s.scenes));
  const sections = film(root, r, src, lengthOf, filesOf(order));
  const entries = talk(root, r, src);
  const offers = choicesNow(src.seen, (file) => r.size(file) !== undefined);
  const seconds = sections.flatMap((s) => s.scenes).reduce((n, c) => n + c.seconds, 0);
  return {
    title: src.timeline.title || production.name, editable: !!src.timeline.editable, seconds, sections, elements: elements(root, r, src, lengthOf, filesOf(order)), entries, cut: order, board: src.board.rows,
    choices: choices(r, src, offers), asks: asks(r, src), waiting: waiting(src, sections, offers), next: src.timeline.next,
    underWay: [...new Set(effortsIn(root).filter((e) => e.state === 'working').flatMap((e) => e.shots))],
    inHand: src.board.inHand, dailies: src.board.dailies, after: src.board.after, now: src.now,
    lastHourGate: src.gates.filter((g) => g.gate === 'hour').map((g) => g.ts).sort((a, b) => b - a)[0],
    references: references(r),
    hearts: hearts(r, hashOf),
    feed: readFeeds(feedPages(root), r.text, (page) => link(src.timeline, { source: page }), (file) => elementsAbout(src.timeline, { file })),
    director: directorLines(r.text(talkFile())),
    bell: readBell(root) ?? { since: now.getTime(), read: {} },
    youtube: uploads(r),
    unread: [...new Set(r.unread)],
  };
}
