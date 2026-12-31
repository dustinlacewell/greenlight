import { resolve } from 'node:path';
import { clockText } from '../../core/formats/times.ts';
import { slashed, tidy } from '../../core/formats/paths.ts';
import { isName, printable } from '../../core/formats/kits.ts';
import type { Shelf } from '../../core/formats/shelf.ts';
import { folderSource, forget, peersOf, setPeers, takenFrom, type Peer } from '../../core/peers/known.ts';
import { ourShelf } from '../../core/peers/shelf.ts';
import { openProduction, real, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { newerThere, pathOf, placeOf, since, thingAt, thingsOn } from '../../core/rules/peers.ts';
import { isFolder } from '../../core/store/files.ts';
import { flag, inWays, option, word, type Given } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { askSite, lastTold, lookAt, noteTold, silent, takeFrom } from '../peers.ts';

const about = `    greenlight peer                                    each peer: what it shares, and what is new since you last asked
    greenlight peer add next-door C:/films/next-door   read the shelf of a production in a folder of this computer
    greenlight peer invite --as our-name               a line for a production on another computer; it works once, for a day
    greenlight peer join LINE --as our-name            the other one runs this with the line
    greenlight peer take next-door stock/sound/rope --look
    greenlight peer shelf                              what we share, and what was held back

Peers over the network are reached while Greenlight's site runs on both sides. Nothing is shared until greenlight.json names it: "share": ["departments/sound", "stock/sound/rope"]. A text that names our film, a person,
a place of the film or the patron's words is held back. \`greenlight find\` searches the pages of the peers, too, behind our own.
A thing that was taken is ours: change it. When the peer has made it better, \`greenlight begin\` and \`greenlight changelog\` say so, and
taking it again replaces only what we left as it came. Nothing of a peer is ever run.`;

const NAME = 'how we call it: small letters, digits, dashes';
const OURS = option('how the other one will see you; what you said last time where it is left out');
const TAKES = inWays({
  '': {},
  add: { name: word(NAME), folder: word('where the other production lies') },
  remove: { name: word(NAME) },
  invite: { as: OURS },
  join: { line: word('the line that the other one sent'), as: OURS },
  shelf: {},
  take: { name: word(NAME), thing: word('a thing on its shelf, or a folder of them'), look: flag('only say what would happen') },
});

export default command({
  about,
  takes: TAKES,
  run(desk, args: Given<typeof TAKES>) {
    switch (args.way) {
      case '': return overview(desk);
      case 'add': return add(desk, args.name, args.folder);
      case 'remove': return remove(desk, args.name);
      case 'invite': return invite(desk, args.as);
      case 'join': return join(desk, args.line, args.as);
      case 'shelf': return shelf(desk);
      case 'take': return takeFrom(desk, peerNamed(desk.production, args.name), thingNamed(desk.production, args.thing), args.look);
    }
  },
});

function peerNamed(p: Production, name: string): Peer {
  const [found, known] = [peersOf(p).find((peer) => peer.name === name), peersOf(p).map((peer) => peer.name)];
  if (!found) throw new Refused(`There is no peer ${name}. ${known.length ? `There are: ${known.join(', ')}` : 'There is none yet: greenlight peer add NAME FOLDER'}`);
  return found;
}
/** As it stands on a shelf, or by the path it has here. */
function thingNamed(p: Production, typed: string): string {
  const path = typed.replaceAll('\\', '/').replace(/^\.\/|\/+$/g, '');
  return placeOf(path, p.paths) ?? path;
}

/* --- who they are --- */

async function add(desk: Desk, name: string, typed: string): Promise<void> {
  const { production: p, say } = desk;
  if (!isName(name)) throw new Refused('A peer has a name of small letters, digits and dashes: next-door');
  const folder = real(resolve(desk.folder, typed));
  const before = peersOf(p).find((peer) => peer.name === name);
  if (before && (!before.folder || real(before.folder) !== folder)) throw new Refused(`${name} is another one already${before.folder ? `: ${before.folder}` : ''}. First: greenlight peer remove ${name}`);
  if (!isFolder(folder)) throw new Refused(`${tidy(typed)}: no such folder.`);
  if (openProduction(folder).root === p.root) throw new Refused('That is this production itself.');
  const its = await lookAt(desk, { name, folder }, folderSource(p, folder));
  noteTold(p, { name, folder }, its); // what it shares is said below; from here on only what is new
  await setPeers(p, (peers) => ({ ...peers, [name]: slashed(folder) }));
  say(`${name} is a peer now, in ${slashed(folder)}. ${its.files.length ? `It shares ${sharedBy(its)}` : 'It shares nothing yet.'}`);
}

async function remove({ production: p, say }: Desk, name: string): Promise<void> {
  const peer = peerNamed(p, name);
  await setPeers(p, ({ [name]: _, ...others }) => others);
  if (isName(name)) forget(p, peer);
  say(`${name} is no peer any more. What you took from it stays.`);
}

async function invite({ production: p, say }: Desk, as?: string): Promise<void> {
  const { line, until } = await askSite(p, 'invite', { as });
  say(`Send this line to the other one, and to nobody else:\n\n${line}\n\nIt works once, until ${clockText(new Date(until))}. There: greenlight peer join LINE`);
}
async function join({ production: p, say }: Desk, line: string, as?: string): Promise<void> {
  const { name } = await askSite(p, 'join', { line, as });
  say(`${name} is a peer now, over the network. What it shares: greenlight peer`);
}

/* --- what they have --- */

async function overview(desk: Desk): Promise<void> {
  const peers = peersOf(desk.production);
  if (!peers.length) return desk.say('There is no peer yet: greenlight peer invite, or greenlight peer add NAME FOLDER for one on this computer');
  for (const peer of peers) {
    try { desk.say(told(desk.production, peer, await lookAt(desk, peer))); } catch (e) { desk.say(silent(peer, e)); }
  }
  desk.say('\nTo have one here: greenlight peer take NAME THING --look');
}

const MOST = 20;
const some = (all: string[]): string => all.slice(0, MOST).join(', ') + (all.length > MOST ? ` and ${all.length - MOST} more` : '');
/** Parts of the stock by their names, of a department only how many pages. */
function sharedBy(shelf: Shelf): string {
  const pages = new Map<string, number>();
  const things = thingsOn(shelf);
  for (const thing of things.filter((one) => one.startsWith('departments/'))) {
    const department = thing.split('/').slice(0, 2).join('/');
    pages.set(department, (pages.get(department) ?? 0) + 1);
  }
  return some([...things.filter((one) => one.startsWith('stock/')), ...[...pages].map(([name, count]) => `${name} (${count} page${count === 1 ? '' : 's'})`)]);
}

function told(p: Production, peer: Peer, shelf: Shelf): string {
  const before = lastTold(p, peer);
  noteTold(p, peer, shelf);
  const news = before && since(before, shelf);
  const laid = takenFrom(p, peer);
  const newer = laid ? newerThere(shelf, laid) : new Set<string>();
  const line = (title: string, all: string[]): string[] => (all.length ? [`  ${title}: ${some(all)}`] : []);
  return [
    `${peer.name}  ${peer.folder ?? 'over the network'}`,
    ...(shelf.files.length ? [`  shares: ${sharedBy(shelf)}`] : ['  shares nothing']),
    ...(news ? [...line('new', news.fresh), ...line('changed', news.changed), ...line('no longer shared', news.gone)] : []),
    ...(news?.entries ?? []).slice(0, MOST).map((e) => `  - ${e.at.slice(0, 16)}  ${e.things.map((thing) => (e.won[thing] ? `${thing}: ${e.won[thing]}` : thing)).join('; ')}. ${e.learned}`.trimEnd()),
    ...(news && !news.fresh.length && !news.changed.length && !news.gone.length && !news.entries.length ? ['  nothing new since you last asked'] : []),
    ...line('you took', [...new Set(Object.keys(laid?.files ?? {}).map(thingAt))]),
    ...line('of that it has another version now', [...newer]),
  ].join('\n');
}

/* --- what we have --- */

function shelf({ production: p, say }: Desk): void {
  const { shelf: ours, held } = ourShelf(p);
  if (!p.settings.share.length) return say('Nothing is shared. Name what peers may read in greenlight.json: "share": ["departments/sound", "stock/sound/rope"]');
  const count = new Map<string, number>();
  for (const { path } of ours.files) count.set(thingAt(path), (count.get(thingAt(path)) ?? 0) + 1);
  say([
    `Peers may read ${ours.files.length} file${ours.files.length === 1 ? '' : 's'} of ours${ours.files.length ? ':' : '.'}`,
    ...[...count].map(([thing, files]) => `  ${pathOf(thing, p.paths)}${files > 1 ? `  ${files} files` : ''}`),
    ...(ours.changelog.length ? [`and what got better in them: ${ours.changelog.length} of our changelog`] : []),
    ...(held.length ? [`\nHELD BACK: ${held.length}. Only you are told.`, ...held.map(({ path, why }) => `  ${printable(path)}: ${printable(why)}`)] : []),
  ].join('\n'));
}
