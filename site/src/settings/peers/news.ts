/**
 * What happened with the peers between two looks at them, as sentences. All of it comes out of the two looks, so it is told
 * the same whoever did it: this page, another one, a command, or the peer. Pure.
 */
import type { PeerRow, PeersNow } from '../../../shared/peers.ts';
import { countOf } from '../../ui/format.ts';
import { calledOf } from './words.ts';

/** `key`: of one matter; the newer word on it takes the place of the older. `opens`: the page of the peers says more. */
export interface News { key: string; words: string; wrong?: boolean; opens?: boolean }
/** How it stands with a peer; undefined while it is being found out. */
type Standing = 'here' | 'away' | 'unknown' | 'bad' | undefined;
export interface Heard { now: PeersNow; standing: ReadonlyMap<string, Standing> }

const standingOf = ({ here, folder, trouble }: PeerRow): Standing => (here ? 'here' : folder ? 'away' : trouble);

/** What is known after this look. Who is being connected anew, as after a start of the site, keeps the standing they had. */
export const heardOf = (now: PeersNow, before?: Heard): Heard => ({
  now, standing: new Map(now.peers.map((peer) => [peer.name, standingOf(peer) ?? before?.standing.get(peer.name)])),
});

export function newsOf(before: Heard, now: PeersNow, time = Date.now()): News[] {
  const had = new Map(before.now.peers.map((peer) => [peer.name, peer]));
  const has = new Set(now.peers.map((peer) => peer.name));
  return [
    ...now.peers.flatMap((peer) => { const old = had.get(peer.name); return old ? ofPeer(old, peer, before.standing.get(peer.name)) : [joined(peer)]; }),
    ...[...had.keys()].filter((name) => !has.has(name)).map((name) => ({ key: `peer-${name}`, words: `${calledOf(name)} removed` })),
    ...ofInvites(before.now, now, time), ...ofSharing(before.now, now), ...ofLine(before.now, now),
  ];
}

const joined = ({ name }: PeerRow): News => ({ key: `peer-${name}`, words: `${calledOf(name)} joined`, opens: true });

function ofPeer(old: PeerRow, peer: PeerRow, was: Standing): News[] {
  const name = calledOf(peer.name);
  const is = standingOf(peer);
  const news: News[] = [];
  const say = (what: string, words: string, more: Partial<News> = {}) => news.push({ key: `peer-${what}-${peer.name}`, words, ...more });
  if (is && is !== was) {
    if (is === 'unknown') say('line', `${name} needs a new invite`, { wrong: true, opens: true });
    else if (is === 'bad') say('line', `${name} sent something unreadable`, { wrong: true, opens: true });
    else if (is === 'away' && was) say('line', peer.folder ? `${name}: folder missing` : `${name} disconnected`, peer.folder ? { wrong: true, opens: true } : {});
    else if (is === 'here' && was) say('line', `${name} reconnected`);
  }
  const more = (peer.files ?? 0) - (old.files ?? 0);
  if (more > 0) say('files', old.files ? `${name} shared ${countOf(more, 'more file')}` : `${name} shared ${countOf(more, 'file')}`, { opens: true });
  if (peer.taken > old.taken) say('taken', `Took ${countOf(peer.taken - old.taken, 'thing')} from ${name}`);
  if (peer.better > old.better) say('better', `${name} improved ${countOf(peer.better - old.better, 'thing')} you took`, { opens: true });
  return news;
}

/** Without the program that talks with the peers nothing is known of the invites. One that was used is told by its peer. */
function ofInvites(old: PeersNow, now: PeersNow, time: number): News[] {
  if (!old.runs || !now.runs) return [];
  const gone = old.invites.filter(({ id }) => !now.joined[id] && !now.invites.some((one) => one.id === id));
  const used = now.peers.filter((peer) => !old.peers.some((one) => one.name === peer.name)).length;
  if (gone.length <= used) return [];
  return [{ key: 'peers-invite', words: gone.every(({ until }) => until <= time) ? 'Invite expired' : 'Invite withdrawn' }];
}

function ofSharing(old: PeersNow, now: PeersNow): News[] {
  const [had, has] = [old.share.on, now.share.on];
  if (had.length === has.length && has.every((path) => had.includes(path))) return [];
  return [{ key: 'peers-share', words: has.length ? `Now sharing ${countOf(has.length, 'folder')}` : 'Stopped sharing' }];
}

/** No peer can be reached at all, and that it is over. */
function ofLine(old: PeersNow, now: PeersNow): News[] {
  if (!now.runs || old.trouble === now.trouble) return [];
  if (now.trouble) return [{ key: 'peers-line', words: 'Peers unreachable', wrong: true, opens: true }];
  return old.runs ? [{ key: 'peers-line', words: 'Peers reachable again' }] : [];
}
