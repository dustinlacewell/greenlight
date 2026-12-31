/** Which picture a job on the card made: the job's own note of it first; without a note only a guess that is surely right. Pure. */
import { DIR, inAreas } from '../../shared/folders.ts';
import type { Shot } from '../../shared/effort.ts';
import { tokens } from './right-now-words.ts';

/** One line of cache/gpu_queue/made.jsonl, written by the job itself. `ts`: when the file was written to its end. */
export interface Note { ts: number; who: string; what: string; path: string }

export function readNotes(text: string): Note[] {
  return text.split('\n').flatMap((line) => {
    try {
      const { ts, who, what, path } = JSON.parse(line);
      return typeof ts === 'number' && typeof path === 'string' ? [{ ts: Math.round(ts * 1000), who: String(who ?? ''), what: String(what ?? ''), path }] : [];
    } catch { return []; }
  });
}

/** The log can't always tell the name from the job, so the two are one text. */
export const jobKey = (who: string, what: string): string => `${who} ${what}`.replace(/\s+/g, ' ').trim();

const FILM = /\.(mp4|mov|webm)$/i;
/** A result before what lies in a cache, a film before its single pictures, then the newest. */
const rank = (path: string) => (path.startsWith(`${DIR.output}/`) ? 2 : 0) + (FILM.test(path) ? 1 : 0);
export const bestFirst = <T extends { path: string; ts: number }>(notes: T[]): T[] => [...notes].sort((a, b) => rank(b.path) - rank(a.path) || b.ts - a.ts);

export const lastFirst = <T extends { ts: number }>(notes: T[]): T[] => [...notes].sort((a, b) => b.ts - a.ts);

const own = (text: string) => tokens(text).flatMap((w) => [w, w.replace(/\d+/g, '')]).filter((w) => w.length > 1 && !/^\d+$/.test(w));
const named = (text: string) => tokens(text).filter((w) => !/^\d+$/.test(w));
export const workFolder = (path: string): string | undefined => {
  const home = `${DIR.cache}/_`;
  return path.startsWith(home) ? /^([^/]+)\//.exec(path.slice(home.length))?.[1] : undefined;
};

/** The folder that belongs to a maker or a shot says nothing but what the job says. `folders`: all working folders there are. */
function folderSaid(words: string[], who: string, folder: string, folders: string[]): boolean {
  const name = named(folder);
  if (name.length && name.every((w) => words.includes(w))) return true;
  const end = `-${who.toLowerCase()}`;
  return who !== '' && folder.endsWith(end) && folders.filter((f) => f.endsWith(end)).length === 1;
}
/** The folder of another maker of the same work: all but its last word is said. */
const sameWork = (words: string[], folder: string) => { const name = named(folder).slice(0, -1); return name.length > 1 && name.every((w) => words.includes(w)); };
export const answersTo = (who: string, what: string, folders: string[]): string[] => {
  const words = own(`${who} ${what}`);
  return folders.filter((f) => folderSaid(words, who, f, folders) || sameWork(words, f));
};
/** The job names the picture outright: "looks: light-2-head" made light-2-head.png and light-2-head-01.png. */
const calls = (job: string, name: string) => name.split('/').flatMap((p) => [p, p.replace(/-\d+$/, '')])
  .some((p) => p.length > 4 && p.includes('-') && ` ${job.replace(/[^a-z0-9-]+/g, ' ')} `.includes(` ${p} `));

const CALLED = 20;
/** A name that says nothing, in the maker's own folder. */
const SILENTLY = 1;
/** Such work makes no picture as a rule: one that lands meanwhile is of something else. */
const MEASURED = /^(speed|proof|bench|store test|warm test|card test)\b/i;
/** Some films are developed beside the card, by a program of their own, after the turn. A picture that bears the job's full name may come this much later. */
const LATER = 30 * 60_000;

/** Words that say nothing of what is on a picture. */
const SILENT = /^(piece|part|full)$/;
/** "sketch-1.png" is not of the job "sketch-2". */
const otherNumber = (job: string, name: string) => [...name.matchAll(/([a-z]{3,})-?(\d+)/g)].some(([, w, n]) => {
  const said = [...job.matchAll(/([a-z]{3,})-?(\d+)/g)].filter((m) => m[1] === w).map((m) => +m[2]);
  return said.length > 0 && !said.includes(+n);
});

/**
 * How surely a picture that landed in its turn is of a job: 0 is no. The folder must be the job's, and the picture's own
 * name may say no word that the job doesn't say. In the folder of a shot many makers put their pictures, so there a name
 * that says nothing ("g1.png") is not enough; in the maker's own working folder it is.
 */
export const sureness = (who: string, what: string, path: string, folders: string[]): number => judge(who, what, folders)(path);

/** The same for many pictures of one job: what the job says, and which folders are its own, is asked once. */
function judge(who: string, what: string, folders: string[]): (path: string) => number {
  const words = own(`${who} ${what}`);
  const job = `${who} ${what}`.toLowerCase();
  const measured = MEASURED.test(what);
  const known = new Map<string, { said: boolean; same: boolean }>();
  const ask = (key: string, work?: string, shot?: string) => {
    let k = known.get(key);
    if (!k) {
      const place = shot ? named(shot) : [];
      k = work ? { said: folderSaid(words, who, work, folders), same: sameWork(words, work) } : { said: place.length > 0 && place.every((w) => words.includes(w)), same: false };
      known.set(key, k);
    }
    return k;
  };
  return (path) => {
    const work = workFolder(path);
    const shot = work ? undefined : /^[^/]+\/([^/]+)\/(.+)$/.exec(inAreas(path) ?? '');
    if (!work && !shot) return 0;
    const { said, same } = ask(work ? `_${work}` : shot![1], work, shot?.[1]);
    if (!said && !same) return 0;
    const name = (work ? path.slice(8 + work.length) : shot![2]).replace(/\.\w+$/, '').toLowerCase();
    if (work && calls(what.toLowerCase(), name)) return CALLED;
    if (!said) return 0;
    const says = tokens(name).map((w) => w.replace(/\d+/g, '')).filter((w) => w.length > 2 && !SILENT.test(w));
    if (!says.every((w) => words.includes(w)) || otherNumber(job, name)) return 0;
    if (!says.length && (!work || measured)) return 0;
    return says.length + 1;
  };
}

export interface Span { from: number; to: number; who: string; what: string }
const inside = (ts: number, s: Span) => ts >= s.from && ts <= s.to;

export function notesOf(spans: Span[], notes: Map<string, Note[]>): Note[] {
  return bestFirst(spans.flatMap((s) => (notes.get(jobKey(s.who, s.what)) ?? []).filter((n) => inside(n.ts, s))));
}

/**
 * For the rows without a note: a picture goes to the one row it surely belongs to. Where two rows claim it alike, neither
 * gets it. `began`: the first note there is. A job that ran after it and noted nothing made no picture itself, so only a name that speaks of it counts.
 */
export function sureGuesses(rows: Span[][], files: Shot[], folders: string[], began = Infinity): (Shot | undefined)[] {
  const got = rows.map((): Shot[] => []);
  const judges = new Map<string, (path: string) => number>();
  const judgeOf = (s: Span) => { const key = jobKey(s.who, s.what); const j = judges.get(key) ?? judge(s.who, s.what, folders); judges.set(key, j); return j; };
  for (const f of files) {
    if (f.kind === 'audio') continue;
    const claim = (s: Span): number => {
      if (!inside(f.mtime, { ...s, to: s.to + LATER })) return 0;
      const sure = judgeOf(s)(f.path);
      if (sure === SILENTLY && s.to > began) return 0;
      return sure === CALLED || inside(f.mtime, s) ? sure : 0;
    };
    const claims = rows.map((spans, i) => ({ i, sure: Math.max(0, ...spans.map(claim)) }))
      .filter((c) => c.sure > 0).sort((a, b) => b.sure - a.sure);
    if (claims.length && claims[0].sure !== claims[1]?.sure) got[claims[0].i].push(f);
  }
  return got.map((mine) => bestFirst(mine.map((f) => ({ ...f, ts: f.mtime })))[0]).map((f) => f && files.find((x) => x.path === f.path));
}
