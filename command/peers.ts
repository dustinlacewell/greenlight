/** Productions whose shelves we read: looked at again, their words found, what we take from them, and their news (docs/formats/peers.md). */
import { readFileSync, rmSync } from 'node:fs';
import { jsonOf, jsonText } from '../core/formats/json.ts';
import { MOST, readShelf, type Shelf } from '../core/formats/shelf.ts';
import { fetched, folderSource, homeOf, listName, lookAt as lookFrom, peersOf, seen, takenFrom, type Peer } from '../core/peers/known.ts';
import { askLine, lineOf, type Asked } from '../core/peers/line.ts';
import type { Source } from '../core/peers/shelf.ts';
import { at, page, type Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import type { Entry } from '../core/rules/changelog.ts';
import type { Find } from '../core/rules/finds.ts';
import { newsOf, pathOf, thingAt, thingsOn, within } from '../core/rules/peers.ts';
import { filesBelow } from '../core/store/files.ts';
import { writeWhole } from '../core/store/whole.ts';
import type { Desk } from './command.ts';
import { searchedApart, type Need } from './searched.ts';
import { takeIn } from './taking.ts';

type At = Pick<Desk, 'production' | 'now'>;

/** so long a look at a shelf is good for, in milliseconds */
const HOUR = 3_600_000;
/** what a production cannot harm us with by lying there; everything else is a program, or may be one */
const HARMLESS = /\.(md|txt|json|csv|tsv|png|jpe?g|webp|gif|exr|tiff?|wav|flac|mp3|ogg|mp4|mov|mkv|webm)$/i;

/** The one program that talks with the peers does this for us. */
export const askSite = <K extends keyof Asked>(p: Production, what: K, given: Asked[K]['given']): Promise<Asked[K]['answer']> => askLine(lineOf(p.root), what, given);

/** `soft`: one that was away a moment ago is not tried again now. */
function sourceOf(p: Production, peer: Peer, soft = false): Source {
  if (!peer.key) return folderSource(p, peer.folder!);
  return {
    // The site looks, and lays what it saw into the cache that we share with it.
    shelf: async () => { await askSite(p, 'look', { peer: peer.name, soft }); return seen(p, peer)?.shelf; },
    file: async (mark) => {
      const { path } = await askSite(p, 'file', { peer: peer.name, mark });
      const data = readFileSync(path);
      rmSync(path, { force: true });
      return data;
    },
  };
}
/** Over the network the site keeps the copy of its words, under the same lock: here it is only read. */
export async function lookAt(desk: At, peer: Peer, source = sourceOf(desk.production, peer)): Promise<Shelf> {
  return peer.key ? readShelf(await source.shelf()) : lookFrom(desk, peer, source);
}

/** The shelf as `greenlight peer` last told it. */
export function lastTold(p: Production, peer: Peer): Shelf | undefined {
  try { return readShelf(jsonOf(page(p, `${homeOf(p, peer)}/told.json`))); } catch { return undefined; }
}
export const noteTold = (p: Production, peer: Peer, shelf: Shelf): void => writeWhole(at(p, homeOf(p, peer), 'told.json'), jsonText(shelf));

/** Looks again where the last look is older than an hour. Gives a line for each peer that does not answer: it stops nothing. */
export async function lookAgain(desk: At): Promise<string[]> {
  const lines: string[] = [];
  for (const peer of peersOf(desk.production)) {
    const age = desk.now().getTime() - Date.parse(seen(desk.production, peer)?.at ?? '');
    if (age >= 0 && age < HOUR) continue;
    try { await lookAt(desk, peer, sourceOf(desk.production, peer, true)); } catch (e) { lines.push(silent(peer, e)); }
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

/** Lays a thing of a peer down here, with the steps of a kit. `thing`: a place on its shelf, a file or a folder. */
export async function takeFrom(desk: Desk, peer: Peer, thing: string, look: boolean, source?: Source): Promise<number> {
  const { production: p } = desk;
  const its = source ?? sourceOf(p, peer);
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
