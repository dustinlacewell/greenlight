/**
 * What stands in the feed of one department: the posts of its jobs, what they made and nobody has put up, what it
 * learned, and what others said to it where it answered. Home's feed has all of it; the parts of the page are the same. Pure.
 */
import { PATRON } from '../../../../core/formats/feed.ts';
import { isNamed } from '../../../../core/rules/told.ts';
import { isIn, DIR } from '../../../shared/folders.ts';
import type { Shot } from '../../../shared/effort.ts';
import type { FeedEvent } from '../../../shared/feed.ts';
import { dayOf, type Beat, type DayLine, type DeptFeed, type HistoryStories, type LookedBack, type Story } from '../../../shared/history.ts';
import { DIRECTOR, threadsOf, type Thread } from '../../../shared/threads.ts';
import type { Entry } from '../../../shared/types.ts';
import { daysOf, type History } from './answers.ts';
import { writers, type Back } from './learned.ts';
import { makerIn, type HistoryFacts } from './rows.ts';
import { storiesOf } from './stories.ts';

/** `backs` are read from the disk only when a feed asks for them. */
export interface Told { facts: HistoryFacts; history: History; entries: Entry[]; events: FeedEvent[]; backs: () => Back[] }

const LOVED = 6;
/** They bring what others made. */
const BRINGS = ['', 'you', PATRON, DIRECTOR];
const isJob = (who: string) => !BRINGS.includes(who.toLowerCase());

/** Whose a file is: of the job that put it up or told of it, else of the job it lies under. */
function ownersIn({ facts: f, events }: Told): (path: string) => string[] {
  const brought = new Map<string, string>();
  const bring = (path: string, who: string) => { if (isJob(who) && !brought.has(path)) brought.set(path, who); };
  for (const e of events) if (e.what === 'post' && e.file) bring(e.file, e.who);
  for (const s of f.steps) for (const path of s.files) bring(path, s.who);
  return (path) => {
    const who = brought.get(path);
    const told = who ? f.depts.ofWho(who) : [];
    if (told.length) return told;
    const lies = f.depts.ofFile(path, f.shot(path)?.mtime ?? 0);
    return lies.length ? lies : makerIn(f, path);
  };
}

interface Made { day: string; story: Story; beats: { beat: Beat; of: string[] }[] }
interface Known { threads: Thread[]; owners: (path: string) => string[]; made: Made[] }

/** What nobody has put up, with whose it is, for all days. */
function madeIn({ facts: f, history }: Told, posted: ReadonlySet<string>, owners: Known['owners']): Made[] {
  const of = (b: Beat): string[] => { const told = isJob(b.who) ? f.depts.ofWho(b.who) : []; return told.length ? told : owners(b.file!.path); };
  return daysOf(history).flatMap((day) => storiesOf(f, history, day).stories.map((story) => ({
    day, story, beats: story.beats.filter((b) => b.file && b.file.kind !== 'audio' && !posted.has(b.file.path)).map((beat) => ({ beat, of: of(beat) })),
  })));
}

/** All departments ask the same of one state of the film. */
const held = new WeakMap<History, { events: FeedEvent[]; known: Known }>();
function knownOf(told: Told): Known {
  const have = held.get(told.history);
  if (have?.events === told.events) return have.known;
  const threads = threadsOf(told.entries, told.events);
  const owners = ownersIn(told);
  const known = { threads, owners, made: madeIn(told, new Set(threads.flatMap((t) => t.file ?? [])), owners) };
  held.set(told.history, { events: told.events, known });
  return known;
}

export function feedOf(told: Told, id: string): { whole: () => DeptFeed; day: (day: string) => HistoryStories } {
  const { facts: f, entries, events } = told;
  const { threads, owners, made } = knownOf(told);
  const isOwn = (who: string) => isJob(who) && f.depts.ofWho(who).includes(id);
  const names = f.depts.calls(id);
  const touching = new Set(events.filter((e) => e.touches?.some((t) => f.depts.named(t) === id)).map((e) => e.id));

  /** Somebody else calls it, and one of its jobs answers after that. */
  const answers = ({ first, rest }: Thread): boolean => {
    const calls = [first, ...rest].filter((s) => !isOwn(s.who) && (touching.has(s.id) || (s.words.includes('@') && isNamed(s.words, names))));
    return calls.some((c) => rest.some((s) => s.ts >= c.ts && isOwn(s.who)));
  };
  // What was only shown or spoken of has no maker's post: there the file says whose it is.
  const stands = (t: Thread): boolean => isOwn(t.first.who) || answers(t) || (!t.post && !!t.file && owners(t.file).includes(id));

  /** One for each look-back that changed a page of its own. */
  const learned = (): LookedBack[] => told.backs().filter((b) => writers(f.depts, b).includes(id)).flatMap((b) => {
    const own = b.changed.filter((c) => c.page && isIn(c.page, `${DIR.departments}/${id}`));
    return own.length && b.back.learned ? [{ path: b.path, ts: b.ts, said: b.back.learned, changed: own }] : [];
  });
  const mine = made.flatMap(({ day, story, beats }): { day: string; story: Story }[] => {
    const own = beats.filter((b) => b.of.includes(id)).map((b) => b.beat);
    return own.length ? [{ day, story: { ...story, beats: own } }] : [];
  });

  const loved = (): Shot[] => {
    const given = [...f.hearts.map((h) => ({ path: h.file, at: Date.parse(h.at.replace(' ', 'T')) || 0 })), ...entries.flatMap((e) => (e.grade === 'loved' && e.file ? [{ path: e.file, at: e.ts }] : []))];
    const paths = new Set(given.sort((a, b) => b.at - a.at).map((g) => g.path));
    const out: Shot[] = [];
    for (const path of paths) {
      const shot = f.shot(path);
      if (shot && shot.kind !== 'audio' && owners(path).includes(id)) out.push(shot);
      if (out.length === LOVED) break;
    }
    return out;
  };

  return {
    whole() {
      const posts = threads.filter(stands);
      const days = [...posts.flatMap((t) => (t.first.ts > 0 ? [dayOf(t.first.ts)] : [])), ...mine.map((m) => m.day), ...learned().map((l) => dayOf(l.ts))];
      const line = (day: string): DayLine => ({ day, talks: 0, media: 0, words: 0, faces: [], loved: [], posts: days.filter((d) => d === day).length });
      return { days: [...new Set(days)].sort().reverse().map(line), posts: posts.map((t) => t.id), loved: loved() };
    },
    day: (day) => ({ day, stories: mine.filter((m) => m.day === day).map((m) => m.story), besides: [], depts: f.depts.all, learned: learned().filter((l) => dayOf(l.ts) === day) }),
  };
}
