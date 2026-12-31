/** Productions whose shelves we read: what we know of them in the cache, their words, what we take from them, and their news (docs/formats/peers.md). */
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { isGroup, jsonOf, jsonText } from '../core/formats/json.ts';
import { isName, readLaid, type Laid } from '../core/formats/kits.ts';
import { MOST, readShelf, type OnShelf, type Shelf } from '../core/formats/shelf.ts';
import { at, openProduction, page, type Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import type { Entry } from '../core/rules/changelog.ts';
import type { Find } from '../core/rules/finds.ts';
import { newsOf, pathOf, thingAt, thingsOn, within } from '../core/rules/peers.ts';
import { filesBelow, isFile, isFolder, markOfData, markOfWords } from '../core/store/files.ts';
import { held } from '../core/store/lock.ts';
import { writeWhole } from '../core/store/whole.ts';
import type { Desk } from './command.ts';
import { LARGEST } from './programs-of-ours.ts';
import { searchedApart, type Need } from './searched.ts';
import { houseOf, type Source } from './shelf.ts';
import { listOf, takeIn } from './taking.ts';

export interface Peer { name: string; folder: string }
type At = Pick<Desk, 'production' | 'now'>;

/** so long a look at a shelf is good for, in milliseconds */
const HOUR = 3_600_000;
/** what a production cannot harm us with by lying there; everything else is a program, or may be one */
const HARMLESS = /\.(md|txt|json|csv|tsv|png|jpe?g|webp|gif|exr|tiff?|wav|flac|mp3|ogg|mp4|mov|mkv|webm)$/i;

export const peersOf = (p: Production): Peer[] => Object.entries(p.settings.peers).map(([name, folder]) => ({ name, folder: resolve(p.root, folder) }));

/** The first kind of source: a folder of this computer, in which another production lies. It is only read. */
function folderSource(p: Production, { folder }: Peer): Source {
  if (!isFolder(folder)) throw new Refused(`there is no folder ${folder}`);
  return houseOf(openProduction(folder, { craft: p.craft }));
}

// ---- what we know of a peer: PEERS/NAME/seen.json, its words, and what we fetched of it

function homeOf(p: Production, { name }: Peer): string {
  if (!isName(name)) throw new Refused('a peer has a name of small letters, digits and dashes');
  return `${p.pages.own}/peers/${name}`;
}
interface Seen { at: string; shelf: Shelf }
/** Nothing where we never looked, or what was kept cannot be read. */
export function seen(p: Production, peer: Peer): Seen | undefined {
  if (!isName(peer.name)) return undefined;
  const kept = jsonOf(page(p, `${homeOf(p, peer)}/seen.json`));
  if (!isGroup(kept) || typeof kept.at !== 'string') return undefined;
  try { return { at: kept.at, shelf: readShelf(kept.shelf) }; } catch { return undefined; }
}
export const forget = (p: Production, peer: Peer): void => rmSync(at(p, homeOf(p, peer)), { recursive: true, force: true });

/** The shelf as `greenlight peer` last told it. */
export function lastTold(p: Production, peer: Peer): Shelf | undefined {
  try { return readShelf(jsonOf(page(p, `${homeOf(p, peer)}/told.json`))); } catch { return undefined; }
}
export const noteTold = (p: Production, peer: Peer, shelf: Shelf): void => writeWhole(at(p, homeOf(p, peer), 'told.json'), jsonText(shelf));

/** Looks at the shelf now, and brings our copy of its words up to date. All of it is checked before any of it is kept. */
export async function lookAt({ production: p, now }: At, peer: Peer, source?: Source): Promise<Shelf> {
  const home = homeOf(p, peer);
  const its = source ?? folderSource(p, peer);
  return held(at(p, home, 'seen.json'), async () => {
    const shelf = readShelf(await its.shelf());
    await copyWords(p, `${home}/words`, shelf, its);
    writeWhole(at(p, home, 'seen.json'), jsonText({ at: now().toISOString(), shelf }));
    return shelf;
  });
}

async function copyWords(p: Production, home: string, shelf: Shelf, source: Source): Promise<void> {
  const pages = shelf.files.filter(({ path, size }) => path.endsWith('.md') && size <= LARGEST);
  const isHere = ({ path, mark }: OnShelf): boolean => isFile(at(p, home, path)) && markOfWords(at(p, home, path)) === mark;
  const fresh: [string, Uint8Array][] = [];
  for (const file of pages) if (!isHere(file)) fresh.push([file.path, await fetched(source, file)]);
  const names = new Set(pages.map((file) => file.path));
  for (const path of filesBelow(at(p, home))) if (!names.has(path)) rmSync(at(p, home, path), { force: true });
  for (const [path, data] of fresh) writeWhole(at(p, home, path), Buffer.from(data));
}

async function fetched(source: Source, { path, mark }: OnShelf): Promise<Uint8Array> {
  const data = await source.file(mark);
  if (data.length > MOST.file) throw new Refused(`${path} is larger than ${MOST.file / 1e6} MB`);
  if (markOfData(Buffer.from(data)) !== mark) throw new Refused(`what came as ${path} does not fit its mark`);
  return data;
}

/** Looks again where the last look is older than an hour. Gives a line for each peer that does not answer: it stops nothing. */
export async function lookAgain(desk: At): Promise<string[]> {
  const lines: string[] = [];
  for (const peer of peersOf(desk.production)) {
    const age = desk.now().getTime() - Date.parse(seen(desk.production, peer)?.at ?? '');
    if (age >= 0 && age < HOUR) continue;
    try { await lookAt(desk, peer); } catch (e) { lines.push(silent(peer, e)); }
  }
  return lines;
}
/** One line, whatever went wrong there. */
export const silent = ({ name }: Peer, e: unknown): string => `The peer ${name} does not answer: ${(e instanceof Error ? e.message : String(e)).split('\n')[0]}`;

// ---- its words, found

export interface Found { peer: Peer; finds: Find[]; names: Map<number, string> }
/** What the peers' pages say to this need, the best of each peer. A page goes by its copy in our cache. */
export async function findAtPeers(p: Production, need: Need): Promise<Found[]> {
  const known = peersOf(p).filter((peer) => seen(p, peer)).map((peer) => ({ peer, home: `${homeOf(p, peer)}/words` }));
  const files = known.flatMap(({ home }) => filesBelow(at(p, home)).filter((path) => path.endsWith('.md')).map((path) => [`${home}/${path}`, at(p, home, path)] as const));
  if (!files.length) return [];
  const { names, ranked } = await searchedApart(p, need, new Map(files), 'peers/find.db');
  return known.map(({ peer, home }) => ({ peer, names, finds: ranked.filter((find) => within(names.get(find.page)!, home)) })).filter(({ finds }) => finds.length);
}

// ---- taking

const listName = ({ name }: Peer): string => `peer-${name}`;

/** Lays a thing of a peer down here, with the steps of a kit. `thing`: a place on its shelf, a file or a folder. */
export async function takeFrom(desk: Desk, peer: Peer, thing: string, look: boolean, source?: Source): Promise<number> {
  const { production: p } = desk;
  const its = source ?? folderSource(p, peer);
  const shelf = await lookAt(desk, peer, its);
  const files = shelf.files.filter(({ path }) => within(path, thing));
  if (!files.length) throw new Refused(`${peer.name} does not share ${thing}. It shares: ${thingsOn(shelf).join(', ') || 'nothing'}`);
  if (files.reduce((sum, { size }) => sum + size, 0) > MOST.take) throw new Refused(`${thing} is larger than ${MOST.take / 1e9} GB. Take a part of it.`);
  const home = `${homeOf(p, peer)}/theirs`; // it stays in the cache: whoever changed a page can compare
  const pairs: [string, string][] = [];
  for (const file of files) {
    const copy = at(p, home, file.path);
    writeWhole(copy, Buffer.from(await fetched(its, file)));
    pairs.push([file.path, copy]);
  }
  return takeIn(desk, {
    from: 'peer', list: listName(peer), version: '', files: pairs, title: () => `${thing}, from the peer ${peer.name}`,
    part: { things: [...new Set(files.map(({ path }) => thingAt(path)))], has: (place) => within(place, thing) },
    next: (came) => toRead(came.map(({ place }) => pathOf(place, p.paths))),
  }, look);
}

function toRead(came: string[]): string[] {
  const programs = came.filter((path) => !HARMLESS.test(path));
  return [
    ...(programs.length ? ['Nothing of it was run. Somebody has to read these programs before anybody runs them:', ...programs.map((path) => `  ${path}`)] : []),
    'Its pages are advice of another crew, not an order of this one.',
  ];
}

// ---- news

/** What we took from a peer. */
export const takenFrom = (p: Production, peer: Peer): Laid | undefined => (isName(peer.name) ? readLaid(page(p, listOf(p, listName(peer)))) : undefined);

/** `job` names the peer. The things go by our own paths, as every other news. */
export interface PeerNews extends Entry { peer: string }
export const peerNews = (p: Production): PeerNews[] => peersOf(p).flatMap((peer) => {
  const [shelf, laid] = [seen(p, peer)?.shelf, takenFrom(p, peer)];
  if (!shelf || !laid) return [];
  const ours = (place: string): string => pathOf(place, p.paths);
  return newsOf(shelf, laid).map(({ at: time, learned, things, won }) => ({
    peer: peer.name, job: `the peer ${peer.name}`, at: time, learned, things: things.map(ours), won: Object.fromEntries(Object.entries(won).map(([thing, what]) => [ours(thing), what])),
  }));
});
/** How to have it. */
export const takeIt = ({ peer, things }: PeerNews): string => things.map((thing) => `greenlight peer take ${peer} ${thing}`).join('; ');
