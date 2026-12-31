/** What we know of our peers: their shelves and their words in the cache, and what we took from them (docs/formats/peers.md). */
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { isGroup, jsonOf, jsonText } from '../formats/json.ts';
import { isName, LISTS, readLaid, type Laid } from '../formats/kits.ts';
import { keyIn } from '../formats/peers.ts';
import { LARGEST } from '../formats/programs.ts';
import { withSetting, type Whole } from '../formats/settings.ts';
import { MOST, readShelf, type OnShelf, type Shelf } from '../formats/shelf.ts';
import { at, openProduction, page, type Production } from '../production.ts';
import { Refused } from '../refused.ts';
import { filesBelow, isFile, isFolder, markOfData, markOfWords } from '../store/files.ts';
import { held } from '../store/lock.ts';
import { changePage, TEXT } from '../store/page.ts';
import { writeWhole } from '../store/whole.ts';
import { houseOf, type Source } from './shelf.ts';

/** In a folder of this computer, or, with a `key`, over the network. */
export type Peer = { name: string; folder: string; key?: undefined } | { name: string; key: string; folder?: undefined };
export interface Now { production: Production; now(): Date }

export const peersOf = (p: Production): Peer[] => Object.entries(p.settings.peers).map(([name, written]) => {
  const key = keyIn(written);
  return key ? { name, key } : { name, folder: resolve(p.root, written) };
});

type Peers = Whole['peers'];
/** Read again under the lock: somebody may have written meanwhile. */
export async function setPeers(p: Production, change: (peers: Peers) => Peers): Promise<void> {
  await changePage(p.config, TEXT, (text) => withSetting(text, 'peers', change((JSON.parse(text.replace(/^\uFEFF/, '')) as { peers?: Peers }).peers ?? {})));
}

/** A folder of this computer in which another production lies. It is only read. */
export function folderSource(p: Production, folder: string): Source {
  if (!isFolder(folder)) throw new Refused(`there is no folder ${folder}`);
  return houseOf(openProduction(folder, { craft: p.craft }));
}

// ---- in the cache: PEERS/NAME/seen.json, its words, and what we fetched of it

export function homeOf(p: Production, { name }: Peer): string {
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

/** Looks at the shelf now, and brings our copy of its words up to date. All of it is checked before any of it is kept. */
export async function lookAt({ production: p, now }: Now, peer: Peer, its: Source): Promise<Shelf> {
  const home = homeOf(p, peer);
  return held(at(p, home, 'seen.json'), async () => {
    const shelf = readShelf(await its.shelf());
    await copyWords(p, `${home}/words`, shelf, its);
    writeWhole(at(p, home, 'seen.json'), jsonText({ at: now().toISOString(), shelf }));
    return shelf;
  });
}

const pagesOn = (shelf: Shelf): OnShelf[] => shelf.files.filter(({ path, size }) => path.endsWith('.md') && size <= LARGEST);
const isHere = (p: Production, words: string, { path, mark }: OnShelf): boolean => isFile(at(p, words, path)) && markOfWords(at(p, words, path)) === mark;
/** The pages of this shelf of which our copy is missing or another. */
export const lackedOf = (p: Production, peer: Peer, shelf: Shelf): OnShelf[] => pagesOn(shelf).filter((file) => !isHere(p, `${homeOf(p, peer)}/words`, file));

async function copyWords(p: Production, home: string, shelf: Shelf, source: Source): Promise<void> {
  const pages = pagesOn(shelf);
  const fresh: [string, Uint8Array][] = [];
  for (const file of pages) if (!isHere(p, home, file)) fresh.push([file.path, await fetched(source, file)]);
  const names = new Set(pages.map((file) => file.path));
  for (const path of filesBelow(at(p, home))) if (!names.has(path)) rmSync(at(p, home, path), { force: true });
  for (const [path, data] of fresh) writeWhole(at(p, home, path), Buffer.from(data));
}

export async function fetched(source: Source, { path, mark }: OnShelf): Promise<Uint8Array> {
  const data = await source.file(mark);
  if (data.length > MOST.file) throw new Refused(`${path} is larger than ${MOST.file / 1e6} MB`);
  if (markOfData(Buffer.from(data)) !== mark) throw new Refused(`what came as ${path} does not fit its mark`);
  return data;
}

// ---- what we took

export const listName = ({ name }: Peer): string => `peer-${name}`;
/** What was laid down here under this name, a kit or a peer's. */
export const listOf = (p: Production, name: string): string => `${p.paths.stock}/${LISTS}/${name}.json`;
export const takenFrom = (p: Production, peer: Peer): Laid | undefined => (isName(peer.name) ? readLaid(page(p, listOf(p, listName(peer)))) : undefined);
