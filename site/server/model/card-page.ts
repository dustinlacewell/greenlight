/** The graphics card: what it draws now, what waits, what came off it today. Only what is known is said. Pure. */
import type { CameOut, CardPage, CardRow, Shot } from '../../shared/effort.ts';
import type { CardJob, RightNow } from '../../shared/right-now.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { stamp } from '../../../core/formats/times.ts';
import { unix } from '../../../core/formats/text.ts';
import type { Joiner } from './effort-join.ts';
import { notesOf, sureGuesses, type Note, type Span } from './card-pictures.ts';
import { answers, said, tokens } from './right-now-words.ts';

export interface Turn { ts: number; who: string; what: string; held: number; done: boolean }

/** cache/gpu_queue/log.txt: "12-27 02:56  quay       shuts, film    waited  0 s, held  35 s  done". The hour is the end. */
export function readTurns(text: string, now = new Date()): Turn[] {
  return unix(text).split('\n').flatMap((line) => {
    const m = /^(\d\d-\d\d \d\d:\d\d) {2}(.{10,}?) +waited +\d+ s, held +(\d+) s {2}(.*)$/.exec(line);
    if (!m) return [];
    // The name fills ten places; a longer one is followed by one blank, and nothing tells it from the job.
    const [who, what] = m[2][10] === ' ' && /^\S+ *$/.test(m[2].slice(0, 10)) ? [m[2].slice(0, 10).trim(), m[2].slice(11).trim()] : ['', m[2].trim()];
    return [{ ts: stamp(m[1], now), who, what, held: +m[3], done: m[4].trim() === 'done' }];
  });
}

const midnight = (now: number) => new Date(now).setHours(0, 0, 0, 0);
/** Until 6 in the morning the evening before is still today. */
const dayFrom = (now: number) => (new Date(now).getHours() < 6 ? now - 6 * 3_600_000 : midnight(now));
/** The crew numbers its tries: "stills m9", "film final.mp4", "stills -.51,4.0". To somebody who only wants to know what was drawn they are all "stills" and "film". */
const plain = (job: string) => job.replace(/ [\w-]+\.(png|mp4)$/i, '').replace(/ (?=\w*\d)[a-z]{0,2}\d+[a-z]?$/i, '').replace(/ [-.,\d]*\d$/, '')
  .replace(/(, (?:\w+, )?(?:stills?|film)) \w+$/i, '$1').trim();
const nameOf = (t: Turn) => said(plain(t.what || t.who) || t.who);
/** The same job again within this time belongs to the same piece of work: others take their turns in between. */
const SAME = 45 * 60_000;

export interface CardFacts {
  now: number; card: RightNow['card']; turns: Turn[]; join: Joiner;
  /** pictures and films that lie about, for the turns that noted nothing; `folders`: the names of all working folders */
  files: Shot[]; folders?: string[];
  /** what the jobs noted themselves, by jobKey; `shot`: such a file as it stands now, or nothing */
  notes?: Map<string, Note[]>; shot?: (path: string) => Shot | undefined;
}

const folderOf = (path: string) => path.slice(0, path.lastIndexOf('/'));

/** Whose work it is where no picture of it is left: the effort of the folder that answers best to its words. */
function ownerOf(words: string[], folders: string[], join: Joiner): string | undefined {
  let top: { folder: string; score: number } | undefined;
  for (const folder of folders) { const score = answers(words, folder); if (score > (top?.score ?? 0.9)) top = { folder, score }; }
  return join.named(words.join(' ')) ?? (top && join.ofFile(top.folder));
}

export function cameOut({ now, turns, files, folders = [], notes = new Map(), shot = () => undefined, join }: CardFacts): CameOut[] {
  interface Row extends CameOut { spans: Span[]; words: string[] }
  const out: Row[] = [];
  for (const t of turns) {
    if (t.ts < dayFrom(now)) continue;
    const name = nameOf(t);
    // the log names the minute alone, so the end may lie up to a minute later
    const span = { from: t.ts - t.held * 1000, to: t.ts + 65_000, who: t.who, what: t.what };
    const words = tokens(`${t.who} ${t.what}`);
    const same = out.find((r) => r.name === name && t.ts - r.ts < SAME);
    if (!same) out.push({ key: `${t.ts}:${name}`, name, ts: t.ts, seconds: t.held, spans: [span], words, ...(t.done ? {} : { broke: true }) });
    else {
      Object.assign(same, { ts: t.ts, seconds: same.seconds + t.held, words: [...new Set([...same.words, ...words])], broke: t.done ? undefined : true });
      same.spans.push(span);
    }
  }
  const places = [...new Set(files.map((f) => folderOf(f.path)))];
  const all = [...notes.values()].flat();
  const known = new Set(all.map((n) => n.path));
  const began = all.reduce((least, n) => Math.min(least, n.ts), Infinity);
  // the first that still stands
  const noted = (spans: Span[]) => { for (const n of notesOf(spans, notes)) { const s = shot(n.path); if (s) return s; } };
  const faces = out.map((r) => noted(r.spans));
  const guessed = sureGuesses(out.map((r, i) => (faces[i] ? [] : r.spans)), files.filter((f) => !known.has(f.path)), folders, began);
  return out.map(({ spans: _, words, ...row }, i) => {
    const face = faces[i] ?? guessed[i];
    return { ...row, face, effort: (face && join.ofFile(face.path)) ?? ownerOf(words, places, join) };
  }).sort((a, b) => b.ts - a.ts);
}

export function cardOf(facts: CardFacts): CardPage {
  const row = (j: CardJob): CardRow => ({
    key: j.key, name: said(plain(j.name) || j.name), since: j.since, done: j.done, of: j.of, ready: j.ready,
    face: j.picture && !j.guessed ? { ...j.picture, kind: kindOf(j.picture.path) ?? 'image' } : undefined,
    effort: (j.picture && !j.guessed ? facts.join.ofFile(j.picture.path) : undefined) ?? (j.thing ? facts.join.ofShots([j.thing]) : undefined) ?? facts.join.named(j.name),
  });
  const { holder, waits, outside, freeSince } = facts.card;
  return { now: holder && row(holder), outside, freeSince: holder || outside ? undefined : freeSince, waits: waits.map(row), came: cameOut(facts) };
}
