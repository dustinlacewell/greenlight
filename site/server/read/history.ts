/** Gathers History from the disk and keeps it a few seconds, however many pages look. Nothing is written. */
import { DIR, olderFolders, pages } from '../../shared/folders.ts';
import { filmTree } from './film-tree.ts';
import { foldCards } from '../../shared/fold.ts';
import { dayOf, isDay, saidKey, type Behind, type HistoryRow, type Message } from '../../shared/history.ts';
import type { Shot } from '../../shared/effort.ts';
import type { State } from '../../shared/types.ts';
import { dayAnswer, dayLines, historyOf, mediaAnswer, type History } from '../model/history/answers.ts';
import { feedOf } from '../model/history/feed-of.ts';
import { storiesOf } from '../model/history/stories.ts';
import { isTry } from '../model/history/media.ts';
import { placesOf } from '../model/history/places.ts';
import { production } from '../production.ts';
import { programOf } from '../model/history/programs.ts';
import { roomOf } from '../model/history/rooms.ts';
import { filesOf, orderRow, orders, roomRows, rowsOf, toldFiles, type HistoryFacts } from '../model/history/rows.ts';
import { plainPlace } from '../model/studio-words.ts';
import type { TalkRow } from '../model/studio-talks.ts';
import { backsIn } from './history-learned.ts';
import { around, messagesOfTalk, talksAbout } from './history-around.ts';
import { toldOfRoom } from './history-message.ts';
import { effortsIn } from './efforts-now.ts';
import { readSteps } from './efforts.ts';
import { namer, roomsIn } from './history-rooms.ts';
import { looked } from './looked.ts';
import { part, type Part } from './part.ts';
import { shotAt } from './shot-at.ts';
import { isFolder, list, read } from './studio-disk.ts';
import { departmentsIn } from './studio-facts.ts';
import { came, front } from './studio-parse.ts';
import { pageTurns } from '../../../core/formats/record.ts';
import { rows as talkRows } from './studio-record.ts';
import { readTimeline } from '../../../core/formats/timeline.ts';
import { readVerdictPage } from './verdicts.ts';
import { isVerdictPage } from '../../../core/formats/folders.ts';
import { recordOf } from '../../../core/production.ts';

const KEEP = 2500;
interface Kept { facts: HistoryFacts; history: History }
const held = new Map<string, { at: number; kept: Promise<Kept> }>();

/** What each verdict is about, by the id its entry has. */
function aboutIn(root: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const file of list(root, DIR.verdicts).files.filter(isVerdictPage)) {
    const kind = file.slice(0, -3);
    readVerdictPage(kind, read(root, `${DIR.verdicts}/${file}`) ?? '').items.forEach((v, i) => out.set(`verdict:${v.kind}:${i}:${v.title}`, v.about));
  }
  return out;
}

/** The scenes and shots of the film, by their folders. */
export function placesIn(root: string) {
  const efforts = effortsIn(root);
  const scenes = filmTree(root).sections.flatMap((s) => s.scenes);
  return placesOf(scenes, efforts, (path) => isFolder(root, path));
}

async function gather(root: string, film: State | undefined): Promise<Kept> {
  const { folders, all: files, holds } = await looked(root);
  const places = placesIn(root);
  const about = aboutIn(root);
  const nameOfPlace = (path: string) => places.named(places.ofPath(path).slice(-1))[0]?.name ?? plainPlace(roomOf(path));
  const steps = readSteps(read(root, pages.steps) ?? '').items;
  const [entries, hearts] = [foldCards(film?.entries ?? []), film?.hearts ?? []];
  const told = new Set(toldFiles({ entries, hearts, steps }));
  const facts: HistoryFacts = {
    entries, hearts, steps, talks: talkRows(root), rooms: roomsIn(root, folders.filter((f) => holds(f, 'talk.md')), nameOfPlace),
    files, isTry: (path) => isTry(path, told), shot: (path) => shotAt(root, path), named: namer(root), about: (e) => about.get(e.id),
    places, depts: departmentsIn(root),
  };
  return { facts, history: historyOf(facts, rowsOf(facts)) };
}

/** What was read last, for who can't wait. */
const ready = new Map<string, Kept>();
function kept(root: string, film: State | undefined): Promise<Kept> {
  const have = held.get(root);
  if (have && Date.now() - have.at < KEEP) return have.kept;
  const next = gather(root, film);
  held.set(root, { at: Date.now(), kept: next });
  next.then((k) => ready.set(root, k), () => held.delete(root));
  return next;
}
export const forgetHistory = (root: string): void => { held.delete(root); };

const pageOf = (root: string, t: TalkRow) => pageTurns(front(read(root, recordOf({ paths: DIR }, t.page)) ?? '').body);
function cameOf(root: string, t: TalkRow): string | undefined {
  const back = pageOf(root, t).filter((x) => x.who === 'maker').pop();
  return back && came(back.text);
}
const pageIn = (key: string) => /^orders?:(.+)$/.exec(key)?.[1];

/** The row of a talk with one maker says how it ended, in the maker's words. */
const withCame = (root: string, facts: HistoryFacts, rows: HistoryRow[]): HistoryRow[] => rows.map((r) => {
  const talk = r.what === 'order' && !r.count ? facts.talks.find((t) => t.page === pageIn(r.key)) : undefined;
  const words = talk && cameOf(root, talk);
  return words ? { ...r, words } : r;
});

/** The row by its name. A talk that stands in a row with others has a name too; a word of theirs is found by any of its ids. */
function rowBy(facts: HistoryFacts, rows: HistoryRow[], key: string): HistoryRow | undefined {
  const talk = key.startsWith('order:') ? facts.talks.find((t) => t.page === pageIn(key)) : undefined;
  return rows.find((r) => r.key === key) ?? rows.find((r) => r.entries?.some((id) => id === key || saidKey(id) === key)) ?? (talk && orderRow(facts, [talk]));
}

const wonPages = (root: string) => [DIR.areas, ...olderFolders()].flatMap((at) => list(root, at).folders
  .map((place) => ({ place, at, text: read(root, `${at}/${place}/won.md`) ?? '' }))).filter((p) => p.text);

/** What lies behind one row. */
function behind(root: string, { facts, history }: Kept, day: string, key: string): Behind | undefined {
  const found = rowBy(facts, history.days.get(day) ?? [], key);
  if (!found) return;
  const [row] = withCame(root, facts, [found]);
  const out: Behind = { row, places: facts.places.named(row.places), depts: facts.depts.all.filter((d) => row.depts.includes(d.id)) };
  if (row.what === 'room') {
    const room = facts.rooms.find((r) => key.startsWith(`room:${roomOf(r.path)}@`));
    const parts = room ? roomRows(facts, room) : [];
    const at = parts.findIndex((p) => p.row.key === row.key && p.row.ts === row.ts);
    const beside = (n: number) => { const r = parts[n]?.row; return r && { day: dayOf(r.ts), key: r.key }; };
    return { ...out, before: beside(at - 1), after: beside(at + 1), messages: parts[at]?.said.map((s) => toldOfRoom(facts, room!, s)) };
  }
  if (row.what === 'order') {
    const group = orders(facts.talks).find((g) => g[0].page === pageIn(row.key)) ?? [];
    if (row.count) return { ...out, talks: group.map((t) => ({ key: `order:${t.page}`, title: t.title.replace(/^[^:]{3,40}:\s+/, ''), came: cameOf(root, t) })) };
    const talk = facts.talks.find((t) => t.page === pageIn(row.key));
    return { ...out, messages: talk ? messagesOfTalk(root, talk, row.end ?? row.ts) : [] };
  }
  const files = row.of ? filesOf(facts, row) : row.files;
  const file = row.files.at(-1)?.path;
  const program = file && row.what !== 'made' ? programOf(file, wonPages(root), (p) => read(root, p) !== undefined, production.extras.dailies) : undefined;
  return { ...out, files, ...(program ? { program } : {}) };
}

/** The picture on top of a past day's page, if the days have been read already. Today opens at its newest end, far below it. */
export function topPicture(root: string, day: string): Shot | undefined {
  const have = ready.get(root);
  return have && isDay(day) && day !== dayOf(Date.now()) ? dayAnswer(have.facts, have.history, day).works[0]?.file : undefined;
}

/** The days of a department's feed, or the stories of one of them. */
function feedPart(root: string, { facts, history }: Kept, film: State | undefined, id: string, day?: string, tab?: string): Part | undefined {
  if (!facts.depts.all.some((d) => d.id === id)) return;
  const feed = feedOf({ facts, history, entries: film?.entries ?? [], events: film?.feed ?? [], backs: () => backsIn(root, facts) }, id);
  if (!day) return part(feed.whole());
  return isDay(day) && tab === 'stories' ? part(feed.day(day)) : undefined;
}

/** /api/history, /api/history/<day>, .../stories, .../media and .../row?key=; with ?of=<department> what of it stands in the feed of that department; /api/history/around?file= is the conversation around a file, ?place= the talks of a shot or scene. */
export async function historyAnswer(root: string, film: State | undefined, url: URL): Promise<Part | undefined> {
  const [, , , day, tab] = url.pathname.split('/').map(decodeURIComponent);
  const have = await kept(root, film);
  const of = url.searchParams.get('of');
  if (of !== null) return feedPart(root, have, film, of, day, tab);
  if (!day) return part({ days: dayLines(have.history) });
  if (day === 'around') {
    const place = url.searchParams.get('place');
    if (place) return part({ talks: talksAbout(have.history, place) });
    // The path is only compared with names; nothing is read by it, and only a file the site may show is spoken of.
    const file = url.searchParams.get('file') ?? '';
    return have.facts.shot(file) && part(around(root, have.facts, file));
  }
  if (!isDay(day)) return;
  if (tab === 'stories') return part(storiesOf(have.facts, have.history, day));
  if (tab === 'media') return part(mediaAnswer(have.facts, have.history, day));
  if (tab === 'row') { const found = behind(root, have, day, url.searchParams.get('key') ?? ''); return found && part(found); }
  const answer = dayAnswer(have.facts, have.history, day);
  return tab ? undefined : part({ ...answer, rows: withCame(root, have.facts, answer.rows) });
}
