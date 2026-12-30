/**
 * Who is told of what in the feeds, and when (docs/formats/feed.md). Pure: events in, lines out.
 *
 * At once: a comment on one's own post, an answer to one's own comment, one's own name (`@rope-light`, or a department of
 * one's own), and the patron and the director on a piece one follows. Together, every quarter of an hour at most or when
 * one posts something: what the others post and say on pieces one follows. Nobody is told of their own doings.
 */
import { KINDS, PATRON, type Event, type Placed } from '../formats/feed.ts';
import { pattern } from '../formats/patterns.ts';
import { escaped, first, words as wordsOf } from '../formats/text.ts';

/** seconds */
const EVERY = 15 * 60;
const MOST = 5;
const LEADS = [PATRON, 'director'];
/** fewer say too little to judge by */
const WORDS = 5;
/** longer than the director's program holds a sleeping maker */
const HELD = 60 * 60_000;

/** A sentence one can decide by whether to look. */
export const isJudgedBy = (words: string): boolean => wordsOf(words).length >= WORDS;

/** What a sleeping maker waits for; nothing where it does not sleep. `asleep`: as the maker's page holds it. `woke`: when it was woken or let go of last, or ''. */
export function sleeping(asleep: { since?: unknown; waits?: unknown } | undefined, woke: string, now: Date): string | undefined {
  const since = typeof asleep?.since === 'string' ? asleep.since : '';
  return +now - Date.parse(since) < HELD && woke < since ? String(asleep!.waits ?? '') : undefined;
}

/** The post of this name; for a comment, the post it stands under. Nothing: nobody made it. */
export function postOf<E extends Event>(events: readonly E[], name: string): E | undefined {
  const named = events.find((e) => e.id === name && e.what !== 'took');
  return named && events.find((e) => e.id === (named.of ?? named.id) && e.what === 'post');
}
/** A post in a few signs: the name of its file, or how it begins. */
export function label(post: Event): string {
  if (post.file) return post.file.slice(post.file.lastIndexOf('/') + 1);
  const said = wordsOf(post.words).join(' ');
  if ([...said].length < 60) return `"${said}"`;
  const start = first(said, 57);
  return `"${start.includes(' ') ? start.slice(0, start.lastIndexOf(' ')) : start} ..."`;
}

export const isNamed = (words: string, names: readonly string[]): boolean =>
  names.some((name) => pattern(String.raw`(?<![\w@])@${escaped(name)}(?![\w-])`, 'i').test(words));

type Why = 'own' | 'answered' | 'called' | 'lead' | 'rest';
export interface Me { me: string; /** departments of one's own */ names: readonly string[]; /** places */ follows: readonly string[] }
/** `rest` is told later, all others at once. Nothing: this is not for me. */
function reason(event: Placed, known: Map<string, Placed>, { me, names, follows }: Me): Why | undefined {
  const post = known.get(event.of ?? event.id);
  if (event.who === me || event.what === 'took' || !post) return undefined;
  if (event.to && known.get(event.to)?.who === me) return 'answered';
  if (event.what === 'comment' && post.who === me) return 'own';
  if (isNamed(event.words, [me, ...names])) return 'called';
  if (!follows.includes(event.place)) return undefined;
  return LEADS.includes(event.who) ? 'lead' : 'rest';
}

/** One line for one post, however many spoke under it. */
function tell(group: Placed[], post: Placed, why: Why, me: string, comments: number): string {
  if (group.includes(post)) {
    const many = comments ? `. ${comments} comment${comments > 1 ? 's' : ''}` : '';
    return `${post.who} posted ${KINDS[post.kind ?? ''] ?? `a ${post.kind ?? ''}`}${why === 'called' ? ' and calls you' : ''}: ${label(post)}${many}  [${post.id}]`;
  }
  const does = why === 'called' ? 'called you under' : why === 'answered' ? 'answered you under' : 'commented on';
  return `${[...new Set(group.map((e) => e.who))].join(', ')} ${does} ${post.who === me ? 'your' : `${post.who}'s`} ${post.kind ?? ''} ${label(post)}  [${post.id}]`;
}

export interface Asked extends Me {
  /** ids told before */
  told: ReadonlySet<string>;
  /** when the rest was last told, and now: seconds */
  togetherAt: number;
  now: number;
  /** one has just posted something */
  posted?: boolean;
  /** every line, however many */
  all?: boolean;
}
/** `ids`: what counts as told now, also behind "and 3 more". */
export interface Told { lines: string[]; ids: string[]; togetherAt: number }

/** `events`: of all pieces, oldest first. */
export function due(events: readonly Placed[], asked: Asked): Told {
  const known = new Map(events.filter((e) => e.what !== 'took').map((e) => [e.id, e]));
  const late = asked.posted || asked.now - asked.togetherAt >= EVERY;
  const groups = new Map<string, { post: string; why: Why; group: Placed[] }>();
  for (const e of events) {
    const why = asked.told.has(e.id) ? undefined : reason(e, known, asked);
    if (!why || (!late && why === 'rest')) continue;
    const post = e.of ?? e.id;
    const one = groups.get(`${why} ${post}`) ?? { post, why, group: [] };
    one.group.push(e);
    groups.set(`${why} ${post}`, one);
  }
  const all = [...groups.values()];
  const inTurn = [...all.filter((g) => g.why !== 'rest'), ...all.filter((g) => g.why === 'rest')];
  const comments = (post: string) => events.filter((e) => e.what === 'comment' && e.of === post).length;
  const lines = inTurn.map(({ group, post, why }) => tell(group, known.get(post)!, why, asked.me, comments(post)));
  const cut = !asked.all && lines.length > MOST;
  return {
    lines: cut ? [...lines.slice(0, MOST), `and ${lines.length - MOST} more: greenlight feed waiting ${asked.me} --all`] : lines,
    ids: all.flatMap((g) => g.group.map((e) => e.id)), togetherAt: all.some((g) => g.why === 'rest') ? asked.now : asked.togetherAt,
  };
}

/** Comments on one's own posts that one never opened. */
export function unopened<E extends Event>(events: readonly E[], me: string, opened: readonly string[]): E[] {
  const mine = new Set(events.filter((e) => e.what === 'post' && e.who === me).map((e) => e.id));
  return events.filter((e) => e.what === 'comment' && mine.has(e.of ?? '') && e.who !== me && !opened.includes(e.id));
}
