import { PATRON, type Placed } from '../../core/formats/feed.ts';
import { jsonOf, jsonText } from '../../core/formats/json.ts';
import { notes } from '../../core/formats/notes.ts';
import { fixed, general } from '../../core/formats/numbers.ts';
import { questions } from '../../core/formats/questions.ts';
import { byName } from '../../core/formats/text.ts';
import { verdicts } from '../../core/formats/verdicts.ts';
import { at, brought, page, verdictPages, what, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { answerSaid, broughtSaid, heartSaid, noteSaid, numbered, verdictSaid, type Said } from '../../core/rules/said.ts';
import { label } from '../../core/rules/told.ts';
import { isFile, read, sizeOf } from '../../core/store/files.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { flag, number, option } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { events } from '../feeds.ts';
import { stopwatch } from '../stopwatch.ts';
import { hearts } from '../waiting.ts';

const about = `    greenlight watch                    waits up to 9 minutes
    greenlight watch --wait 0           what came since you last asked
    greenlight watch --json             all there is, each with its id, for the site

Each thing is handed out once, whole. What was handed out is remembered on the disk, so nothing is lost between two calls.
While they are still writing it waits for a short silence. Exit code 1: nothing came.

With --json nothing is remembered: whoever reads keeps what they had. One line lists all there is, and again whenever
something is new, until the wait is over (docs/formats/inbox.md).`;

/** seconds */
const LOOK_EVERY = 3;
const SILENCE = 12;

export default command({
  about,
  takes: { wait: option('', number, { shown: 'SECONDS' }), json: flag() },
  run: (desk, { wait = 540, json }) => (json ? lists(desk, wait) : tells(desk, wait)),
});

/** All there is, on one line, again whenever it has a new name in it. */
async function lists(desk: Desk, wait: number): Promise<number> {
  const clock = stopwatch(desk, wait, LOOK_EVERY);
  let [last, since]: [Said[] | undefined, number] = [undefined, 0];
  let printed: string | undefined;
  for (;;) {
    const found = look(desk);
    if (found && JSON.stringify(found) !== JSON.stringify(last)) [last, since] = [found, clock.passed()];
    const over = clock.isOver();
    const names = JSON.stringify(last?.map((one) => one.id));
    if (last && names !== printed && (over || clock.passed() - since >= SILENCE)) {
      desk.say(jsonText(last.map(({ id, words, unnamed = false }) => ({ id, words, unnamed }))));
      printed = names;
    }
    if (over) return printed === undefined ? 1 : 0;
    await clock.rest();
  }
}

/** What came since the last time, once. */
async function tells(desk: Desk, wait: number): Promise<number> {
  const kept = at(desk.production, desk.production.pages.own, 'watch.json');
  if (!isFile(kept)) {
    remember(kept, spoken(desk).map((one) => one.words));
    desk.say('From now on nothing of theirs is missed.');
  }
  const before = new Set(handedOut(kept));
  const clock = stopwatch(desk, wait, LOOK_EVERY);
  let [last, since]: [string[], number] = [[], 0];
  for (;;) {
    const fresh = (look(desk) ?? []).map((one) => one.words).filter((words) => !before.has(words));
    if (JSON.stringify(fresh) !== JSON.stringify(last)) [last, since] = [fresh, clock.passed()];
    const over = clock.isOver();
    if (fresh.length && (over || clock.passed() - since >= SILENCE)) {
      desk.say(fresh.join('\n'));
      remember(kept, [...new Set([...before, ...fresh])].sort(byName)); // after they were said: rather one twice than one lost
      return 0;
    }
    if (over) {
      desk.say('Nothing new.');
      return 1;
    }
    await clock.rest();
  }
}

/** A page that is broken holds nothing: everything is told once more. */
function handedOut(kept: string): string[] {
  const lines = jsonOf(read(kept));
  return Array.isArray(lines) ? lines.map(String) : [];
}
const remember = (kept: string, lines: string[]): void => writeWhole(kept, `${jsonText(lines, { indent: 1 })}\n`);

/** Nothing, while somebody is in the middle of writing a page. */
function look(desk: Desk): Said[] | undefined {
  try { return spoken(desk); } catch (e) {
    if (e instanceof Refused || (e as NodeJS.ErrnoException).code) return undefined;
    throw e;
  }
}

/** Everything the patron has said and brought. */
function spoken(desk: Desk): Said[] {
  const p = desk.production;
  return numbered([
    ...notes(page(p, p.pages.notes)).map(noteSaid),
    ...comments(desk),
    ...questions(page(p, p.pages.questions)).filter((q) => q.answer).map(answerSaid),
    // newest first on their page: counted from the oldest, so that a name stays
    ...verdictPages(p).flatMap(({ name, page: path }) => verdicts(page(p, path)).map((v) => verdictSaid(name, v))).reverse(),
    ...hearts(p).map(heartSaid),
    ...brought(p).map((name) => fileSaid(p, name)),
  ]);
}

function fileSaid(p: Production, name: string): Said {
  const size = sizeOf(at(p, name));
  return broughtSaid(name, size, name.endsWith('.md') ? what(p, name) : `(${fixed(size / 1e6, 1)} MB)`);
}

/** What they said in the feeds, with what they said it to. */
function comments(desk: Desk): Said[] {
  const all = events(desk);
  const known = new Map(all.map((e) => [e.id, e]));
  return all.flatMap((e) => {
    const post = known.get(e.of ?? '');
    return e.who === PATRON && e.what === 'comment' && post ? [commentSaid(e, post, known.get(e.to ?? ''))] : [];
  });
}

function commentSaid(e: Placed, post: Placed, to: Placed | undefined): Said {
  const second = e.at === undefined ? '' : ` at second ${general(e.at)}`;
  const answers = to ? `, to ${to.who}: "${to.words}"` : '';
  const pictures = (e.pictures ?? []).map((picture) => ` {picture ${picture}}`).join('');
  const words = `comment, ${e.place}, under ${post.who}'s ${post.kind ?? ''} ${label(post)}${second}${answers}: ${e.words}${pictures} (${e.when.slice(0, 16).replace('T', ' ')})  [${e.id}]`;
  return { id: `comment:${e.id}:${e.when}`, words };
}
