/** What the page of the peers reads and writes on this disk itself, whether or not anybody talks with the peers: what is shared, who they are, what they have. */
import { readFileSync } from 'node:fs';
import { kindOf } from '../../../core/formats/kinds.ts';
import { unfit } from '../../../core/formats/kits.ts';
import { peerNameOf } from '../../../core/formats/peers.ts';
import { withSetting } from '../../../core/formats/settings.ts';
import { forget, peersOf, seen, setPeers, takenFrom } from '../../../core/peers/known.ts';
import { at, openProduction, pageNamed, type Places, type Production } from '../../../core/production.ts';
import { Refused } from '../../../core/refused.ts';
import { newerThere, pathOf, placeOf, thingAt, within } from '../../../core/rules/peers.ts';
import { byName } from '../../../core/formats/text.ts';
import { isFile, isFolder, isLink, isText, namesIn, sizeOf } from '../../../core/store/files.ts';
import { changePage, TEXT } from '../../../core/store/page.ts';
import type { Choice, Live, Option, PeerPage, PeerRow, PeersNow, Read } from '../../shared/peers.ts';
import type { House } from './house.ts';

/** bytes of a page that is shown */
const READABLE = 1_000_000;

/** Every department of ours, and every shelf of the stock. */
function shelvesOf(p: Production): Omit<Option, 'files'>[] {
  const below = (home: 'departments' | 'stock'): string[] => namesIn(at(p, p.paths[home])).filter((name) => isFolder(at(p, p.paths[home], name)) && !/^[._]/.test(name)).sort(byName);
  return [
    ...below('departments').map((name) => ({ path: `departments/${name}`, kind: 'department' as const })),
    ...below('stock').filter((name) => name.toLowerCase() !== 'kits').map((name) => ({ path: `stock/${name}`, kind: 'stock' as const })),
  ];
}

export function choiceOf({ root, places, house }: { root: string; places: Places; house: House }) {
  const open = (): Production => openProduction(root, places);

  function rowOf(p: Production, peer: ReturnType<typeof peersOf>[number], live?: Live): PeerRow {
    const [known, laid] = [seen(p, peer), takenFrom(p, peer)];
    const now = live?.peers[peer.name];
    const looked = known ? Date.parse(known.at) : undefined;
    const last = Math.max(now?.last ?? 0, looked ?? 0);
    return {
      name: peer.name, here: peer.key ? !!now?.here : isFolder(peer.folder!),
      ...(last ? { last } : {}), ...(now?.trouble ? { trouble: now.trouble, words: now.words } : {}), ...(peer.folder ? { folder: peer.folder.replaceAll('\\', '/') } : {}),
      ...(known ? { files: known.shelf.files.length } : {}),
      taken: new Set(Object.keys(laid?.files ?? {}).map(thingAt)).size, better: known && laid ? newerThere(known.shelf, laid).size : 0,
    };
  }

  return {
    now(live?: Live): PeersNow {
      const p = open();
      const last = house.last();
      const { peers: _, ...rest } = live ?? { name: '', invites: [], joined: {}, peers: {} };
      return {
        ...rest, runs: !!live, share: { on: p.settings.share, ...(last ? { files: last.shelf.files.length, held: last.held.length } : {}) },
        peers: peersOf(p).map((peer) => rowOf(p, peer, live)),
      };
    },
    peer({ name }: { name?: unknown }): PeerPage {
      const p = open();
      const peer = peersOf(p).find((one) => one.name === name);
      const [shelf, laid] = peer ? [seen(p, peer)?.shelf, takenFrom(p, peer)] : [];
      const count = new Map<string, number>();
      for (const { path } of shelf?.files ?? []) count.set(thingAt(path), (count.get(thingAt(path)) ?? 0) + 1);
      const taken = new Set(Object.keys(laid?.files ?? {}).map(thingAt));
      const better = shelf && laid ? newerThere(shelf, laid) : new Set<string>();
      return { things: [...count].map(([thing, files]) => ({ name: thing, files, taken: taken.has(thing), better: better.has(thing) })) };
    },
    async remove({ name }: { name?: unknown }): Promise<void> {
      const p = open();
      const peer = peersOf(p).find((one) => one.name === name);
      if (!peer) return;
      await setPeers(p, ({ [peer.name]: _, ...others }) => others);
      if (peerNameOf(peer.name) === peer.name) forget(p, peer);
    },
    /** Where nothing is shared yet, every department is on. */
    async choice({ share }: { share?: unknown }): Promise<Choice> {
      const p = open();
      const shelves = shelvesOf(p);
      const extra = p.settings.share.filter((path) => !shelves.some((one) => one.path === path)).map((path) => ({ path, kind: within(path, 'stock') ? 'stock' as const : 'department' as const }));
      const known = [...shelves, ...extra];
      const wanted = share === undefined ? (p.settings.share.length ? p.settings.share : shelves.filter((one) => one.kind === 'department').map((one) => one.path)) : listed(share, known.map((one) => one.path));
      // What a page names counts as shared or not by all that goes along, so each choice is looked at whole.
      const [all, mine] = await Promise.all([house.look(known.map((one) => one.path)), wanted.length ? house.look(wanted) : undefined]);
      const home = (path: string): string => wanted.find((one) => within(path, one)) ?? '';
      return {
        options: known.map((one) => ({ ...one, files: (wanted.includes(one.path) ? mine! : all).shelf.files.filter(({ path }) => within(path, one.path)).length })).filter((one) => one.files || wanted.includes(one.path)),
        share: wanted, held: mine?.held ?? [],
        goes: (mine?.shelf.files ?? []).map(({ path, size }) => ({ path: pathOf(path, p.paths), size, of: home(path) })),
      };
    },
    async share({ share }: { share?: unknown }): Promise<void> {
      const p = open();
      const wanted = listed(share, [...shelvesOf(p).map((one) => one.path), ...p.settings.share]);
      await changePage(p.config, TEXT, (text) => withSetting(text, 'share', wanted));
    },
    read({ path }: { path?: unknown }): Read {
      const p = open();
      const place = typeof path === 'string' ? placeOf(path, p.paths) : undefined;
      if (!place || unfit(place)) throw new Refused('No such file could be shared.');
      const full = at(p, path as string);
      if (!isFile(full) || (isLink(full) && !pageNamed(p, path as string))) throw new Refused('This file is not there any more.');
      if (kindOf(full) === 'image') return { picture: path as string };
      if (sizeOf(full) > READABLE) return { neither: true };
      const data = readFileSync(full);
      return isText(data) ? { text: data.toString('utf8') } : { neither: true };
    },
  };
}
export type ChoiceDeeds = ReturnType<typeof choiceOf>;

function listed(share: unknown, known: string[]): string[] {
  if (!Array.isArray(share) || share.some((path) => !known.includes(path))) throw new Refused('One of these folders is not there any more. Open the page anew.');
  return [...new Set(share as string[])];
}
