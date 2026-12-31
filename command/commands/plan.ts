import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import * as typed from '../../core/formats/planned.ts';
import { MOST_PLANS, MOST_PLAN_WORDS, MOST_TITLE, planLine, plannedText, readPlanned, whenWords, type Plan, type When } from '../../core/formats/planned.ts';
import type { Settings } from '../../core/formats/settings.ts';
import { flat, strip } from '../../core/formats/text.ts';
import { at, page, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { added, altered, dropped, paused } from '../../core/rules/plans.ts';
import { changePage, type Format } from '../../core/store/page.ts';
import { flag, maybe, Misused, oneOf, option, pair, whole, word } from '../args.ts';
import { command } from '../command.ts';
import { isAMaker } from '../who-plans.ts';

const about = `    greenlight plan add "Look at the night's renders" "Open what came in and tell the patron the best." --daily 09:00
    greenlight plan list
    greenlight plan change ID --weekly mon,thu 10:30
    greenlight plan pause ID          and to go on: greenlight plan pause ID --off
    greenlight plan drop ID

When: one of
    --once "2027-03-02 14:00"     --hourly 15 (minutes past the hour)
    --daily 09:00                 --weekly mon,thu 09:00   (or: workdays 09:00)

The times are those of this computer's clock. The site must run; what was missed while it was off is handed over once.
Write an event down when the patron asks for it in the talk, in words you will understand without the talk. Only the patron
and the director plan. The hour check stands in greenlight.json (director.hour).`;

const DOES = ['add', 'list', 'change', 'pause', 'drop'] as const;

interface Said { what?: string; instruction?: string; once?: string; hourly?: number; daily?: string; weekly?: [string, string]; title?: string; words?: string; off: boolean }

export default command({
  about,
  takes: {
    does: word('', oneOf(DOES)),
    what: maybe('add: the title; else the ID'),
    instruction: maybe('add: what the director should do', undefined, { shown: 'WORDS' }),
    once: option('', undefined, { shown: '"DAY TIME"' }),
    hourly: option('', whole, { alone: 0, shown: 'MINUTE' }),
    daily: option('', undefined, { shown: 'TIME' }),
    weekly: pair('', { shown: 'DAYS TIME' }),
    title: option('change: another title'),
    words: option('change: other words'),
    off: flag('pause: it goes on'),
  },
  async run(desk, { does, ...said }) {
    atMostOneTime(said);
    const { production: p, now, say } = desk;
    const own = p.pages.plans;
    if (does === 'list') {
      say(listed(p, eventsIn(page(p, own), own)));
      return;
    }
    if (await isAMaker(desk)) throw new Refused('Only the patron or the director plans. Say in your report what should happen, and when.');
    if (!said.what) {
      throw new Refused(does === 'add' ? 'greenlight plan add "TITLE" "WHAT TO DO" --daily 09:00' : `greenlight plan ${does} ID. The IDs: greenlight plan list`);
    }
    if (said.off && does !== 'pause') throw new Refused('--off belongs to `greenlight plan pause ID`.');
    const moment = now();
    const when = timeIn(said, moment);
    let told = '';
    await changePage(at(p, own), plansAt(own), (events) => {
      const [next, line] = CHANGES[does](events, said.what!, said, when, moment.getTime());
      told = line;
      return next;
    });
    say(told);
  },
});

function atMostOneTime(said: Said): void {
  const [one, two] = (['once', 'hourly', 'daily', 'weekly'] as const).filter((name) => said[name] !== undefined);
  if (two) throw new Misused(`--${one} and --${two} exclude each other`);
}

/** A page that cannot be read is never taken for an empty one. */
function eventsIn(text: string, path: string): Plan[] {
  const events = readPlanned(text);
  if (!events) throw new Refused(`${path} cannot be read. Look at it: nothing was changed.`);
  return events;
}
const plansAt = (path: string): Format<Plan[]> => ({ parse: (text) => eventsIn(text, path), print: plannedText });

function listed(p: Production, events: Plan[]): string {
  const hour = (p.settings as Settings).director?.hour;
  const lines = events.flatMap((event) => planLine(event) ?? []);
  return [
    ...(hour ? [`hour  The hour check: every hour, the page ${hour} (director.hour in greenlight.json)`] : []),
    ...(lines.length ? lines : [hour ? 'Nothing else is planned.' : 'Nothing is planned.']),
  ].join('\n');
}

function timeIn({ once, hourly, daily, weekly }: Said, now: Date): When | undefined {
  if (once !== undefined) return typed.once(once, now);
  if (hourly !== undefined) return typed.hourly(hourly);
  if (daily !== undefined) return typed.daily(daily);
  return weekly && typed.weekly(...weekly);
}

/** The list as it shall stand, and what is said of it. The very list that was given: nothing is written. */
type Change = (events: Plan[], what: string, said: Said, when: When | undefined, now: number) => [Plan[], string];
const CHANGES: Record<Exclude<(typeof DOES)[number], 'list'>, Change> = { add, change, pause, drop };

function add(events: Plan[], what: string, { instruction }: Said, when: When | undefined, now: number): [Plan[], string] {
  if (!when) throw new Refused('When? --once "2027-03-02 14:00", --hourly 15, --daily 09:00 or --weekly mon,thu 09:00');
  if (events.length >= MOST_PLANS) throw new Refused(`More than ${MOST_PLANS} events cannot be planned.`);
  const given = { title: titleOf(what), words: wordsOf(instruction), when };
  const id = `p-${randomBytes(4).toString('hex')}`;
  return [added(events, given, id, now), `Planned as ${id}: ${given.title}, ${whenWords(when)}.`];
}

function change(events: Plan[], id: string, { instruction, title, words }: Said, when: When | undefined, now: number): [Plan[], string] {
  const old = one(events, id);
  const nothing = 'Say what changes: --title "...", --words "..." or a time.';
  if (instruction !== undefined) throw new Refused(nothing);
  const given = { id, when, title: title === undefined ? undefined : titleOf(title), words: words === undefined ? undefined : wordsOf(words) };
  const next = altered(events, given, now);
  const made = one(next, id);
  if (isDeepStrictEqual(made, old)) throw new Refused(nothing);
  return [next, `Changed: ${planLine(made) ?? made.id}`];
}

function pause(events: Plan[], id: string, { off }: Said, _: unknown, now: number): [Plan[], string] {
  const old = one(events, id);
  if (!!old.paused !== off) return [events, off ? 'It goes on already.' : 'It is paused already.'];
  return [paused(events, { id, paused: !off }, now), `${off ? 'Goes on' : 'Paused'}: ${old.title}`];
}

function drop(events: Plan[], id: string): [Plan[], string] {
  const { title } = one(events, id);
  return [dropped(events, { id }), `Dropped: ${title}`];
}

function one(events: Plan[], id: string): Plan {
  const found = events.find((event) => (event as Plan | null)?.id === id);
  if (!found) throw new Refused(`No event \`${id}\` is planned. greenlight plan list`);
  return found;
}

function checked(text: string, most: number, what: string): string {
  if (!text) throw new Refused(`${what} is missing: greenlight plan add "TITLE" "WHAT TO DO" --daily 09:00`);
  if ([...text].length > most) throw new Refused(`${what} is longer than ${most} signs.`);
  return text;
}
const titleOf = (text: string): string => checked(flat(text), MOST_TITLE, 'The title');
const wordsOf = (text = ''): string => checked(strip(text), MOST_PLAN_WORDS, 'What the director should do');
