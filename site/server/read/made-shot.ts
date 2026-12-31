/** What stands round a work: which shot it belongs to, what started it, what came out to the patron, and by when. */
import { DIR, inAreas, pages } from '../../shared/folders.ts';
import { cap, filmsNamed, first, opening, plain, quoted, section, theirWords } from '../model/made-words.ts';
import { moment } from '../model/made-talks.ts';
import type { MadeCause, MadeFilm, MadeWork } from '../model/made-types.ts';
import type { TalkRow } from '../model/studio-talks.ts';
import { dirs, pic } from './made-disk.ts';
import { talkPath, talkTurns } from './made-strand.ts';
import { readNow } from './now.ts';
import { readSent } from './sent.ts';
import { list, mtime, read } from './studio-disk.ts';
import { readVerdictPage, type Verdict } from './verdicts.ts';
import { isVerdictPage } from '../../../core/formats/folders.ts';
import { ideaOf } from '../../../core/production.ts';

/** The page that says what a piece is: its idea, or a page of its own name. */
export const pageText = (root: string, work: string): string =>
  read(root, ideaOf({ paths: DIR }, work)) ?? read(root, `${DIR.areas}/${work}/${work.split('/')[1]}.md`) ?? '';

/** "output/harbour/first-boat-*" holds "output/harbour/first-boat-1.mp4"; a folder holds what lies in it. */
export function holds(where: string, path: string): boolean {
  const re = new RegExp(`^${where.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}(/|$)`);
  return re.test(path);
}

const namedIn = (where: string[]): string[] => where.flatMap((w) => {
  const m = /^([\w-]+)\/([\w-]+)(?:\/|$)/.exec(inAreas(w) ?? '');
  return m ? [`${m[1]}/${m[2]}`] : [];
});

/**
 * The works of a shot: the folders its `where` names; and those no shot names, whose page names a film that this
 * `where` holds. `claimed`: the `where` of every shot.
 */
export function worksOf(root: string, where: string[], claimed: string[]): string[] {
  const all = new Set(namedIn(where));
  const taken = new Set(namedIn(claimed));
  for (const scene of dirs(root, DIR.areas)) {
    for (const name of dirs(root, `${DIR.areas}/${scene}`)) {
      if (taken.has(`${scene}/${name}`)) continue;
      const films = filmsNamed(opening(pageText(root, `${scene}/${name}`)));
      if (films.some((f) => where.some((w) => holds(w, f)))) all.add(`${scene}/${name}`);
    }
  }
  return [...all];
}

export function verdicts(root: string): Verdict[] {
  return list(root, DIR.verdicts).files.filter(isVerdictPage)
    .flatMap((f) => readVerdictPage(f.slice(0, -3), read(root, `${DIR.verdicts}/${f}`) ?? '').items);
}

const squeezed = (s: string) => s.replace(/\s+/g, ' ').toLowerCase();

/** What started a work: their words on a film its page names, or quoted in the first order, or said of its scene just before. */
export function cause(root: string, title: string, scene: string, page: string, talks: TalkRow[], said: Verdict[]): MadeCause | undefined {
  const lead = [...talks].sort((a, b) => a.start.localeCompare(b.start))[0];
  if (!lead) return;
  const order = talkTurns(root, lead)[0];
  const talk = { path: talkPath(lead), hour: order?.hour };
  const began = moment(lead.start, lead.start.slice(11, 16));
  const films = filmsNamed(opening(page));
  const earlier = said.filter((v) => v.words && v.ts <= began + 600_000).sort((a, b) => b.ts - a.ts);
  const theirs = earlier.find((v) => v.file && films.includes(v.file))
    ?? earlier.find((v) => order && squeezed(order.text).includes(squeezed(v.words).slice(0, 40)))
    ?? earlier.find((v) => v.kind === scene && v.ts >= began - 30 * 60_000);
  if (theirs) {
    return {
      who: 'you', hour: theirs.when.slice(11, 16) || undefined, words: theirWords(theirs.words, title),
      pic: theirs.file ? pic(root, theirs.file) : undefined, talk,
    };
  }
  const quote = order && quoted(order.text)[0];
  if (quote) return { who: 'you', hour: order.hour, words: theirWords(quote, title), talk };
  return order && { who: 'crew', hour: order.hour, words: first(order.text), talk };
}

/** The options shown to them from this work, and which they kept, where the page or a verdict says so. */
export function shown(root: string, work: string, page: string, said: Verdict[]): Pick<MadeWork, 'films' | 'choice'> {
  const mine = (path: string) => path.startsWith(`${DIR.output}/${work}/`);
  const options = readSent(read(root, pages.sent) ?? '').items.filter((s) => mine(s.file)).flatMap((s) => {
    const m = /^Option (\d+): (.+?)\./.exec(s.note);
    const p = m && pic(root, s.file);
    return p ? [{ n: +m![1], name: cap(plain(m![2])), pic: p, ts: s.ts }] : [];
  });
  const last = Math.max(0, ...options.map((o) => o.ts));
  const batch = options.filter((o) => o.ts === last).sort((a, b) => a.n - b.n);
  const chosen = section(page, /patron.s choice|patron chose/i);
  const verdict = said.filter((v) => v.words && v.file && mine(v.file) && v.ts >= last).sort((a, b) => b.ts - a.ts)[0];
  const choice = chosen ? { hour: /\d\d:\d\d/.exec(chosen.head)?.[0], words: quoted(`patron ${chosen.body.split('\n')[0]}`)[0] ?? first(chosen.body) }
    : verdict && batch.length ? { hour: verdict.when.slice(11, 16) || undefined, words: theirWords(verdict.words, '') } : undefined;
  const numbers = choice?.words.match(/\b[1-9]\b/g)?.map(Number);
  const none = /^none\b/i.test(choice?.words ?? '');
  const films: MadeFilm[] = batch.map(({ n, name, pic }) => ({ n, name, pic, kept: none ? false : numbers ? numbers.includes(n) : undefined }));
  return { films: films.length ? films : undefined, choice };
}

export function until(root: string, ids: string[]): string | undefined {
  const lines = readNow(read(root, pages.now) ?? '', mtime(root, pages.now)).making ?? [];
  for (const id of ids) {
    const line = lines.find((l) => l.id === id);
    if (line?.until) {
      const d = new Date(line.until);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }
}
