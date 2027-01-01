/** What the page of the peers says. Pure. */
import type { Choice, Option, PeerRow, PeersNow } from '../../../shared/peers.ts';
import { calledOf } from '../../../../core/formats/peers.ts';
import { countOf, day, hour } from '../../ui/format.ts';

export { calledOf };

/** "today, 9:40 PM", "yesterday, 9:40 PM", "Thu 25 Dec, 9:40 PM" */
export function at(ts: number, now = Date.now()): string {
  const named = day(ts, now);
  return `${/^(Today|Yesterday)$/.test(named) ? named.toLowerCase() : named}, ${hour(ts)}`;
}
/** An invite is good for one day. */
export const until = (ts: number, now = Date.now()): string => `${new Date(ts).getDate() === new Date(now).getDate() ? 'today' : 'tomorrow'}, ${hour(ts)}`;

const lastOf = ({ last }: PeerRow, now?: number): string => (last ? `Last here ${at(last, now)}` : 'Not here yet');
/** Under the name. */
export function stateOf(peer: PeerRow, runs: boolean, now?: number): string {
  if (peer.folder) return peer.here ? 'On this computer' : 'Its folder is missing';
  if (peer.here) return 'Here now';
  if (peer.trouble === 'unknown') return 'It needs a new invite';
  if (peer.trouble === 'bad') return 'It cannot be read';
  return runs && !peer.trouble ? 'Connecting…' : lastOf(peer, now);
}
export const sharesOf = ({ files }: PeerRow): string => (files === undefined ? '' : files ? `Shares ${countOf(files, 'file')}` : 'Shares nothing yet');
/** What we have of it. */
export const tookOf = ({ taken, better }: PeerRow): string => (!taken ? 'Nothing taken' : `${countOf(taken, 'thing')} taken${better ? `, ${better} better now` : ''}`);

export function shareOf({ on, files, held }: PeersNow['share']): string {
  if (!on.length) return 'Nothing yet';
  if (files === undefined) return 'Looking through your files…';
  return `${countOf(files, 'file')}${held ? `, ${held} held back` : ''}`;
}

/** `departments/sound` is called "Sound"; a thing deeper down keeps its way. */
export const optionName = ({ path }: Pick<Option, 'path'>): string => calledOf(path.split('/').slice(1).join(' / '));
/** Two choices of the same folders. */
export const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((one) => b.includes(one));

/** What goes, by the folder that is shared. */
export const groupsOf = ({ goes, options }: Choice): { name: string; files: Choice['goes'] }[] => options
  .map((option) => ({ name: `${optionName(option)}${option.kind === 'stock' ? ', from the stock' : ''}`, files: goes.filter((file) => file.of === option.path) })).filter((group) => group.files.length);

export const sizeOf = (bytes: number): string => (bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`);
