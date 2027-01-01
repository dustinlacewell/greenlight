/** The peers of one production as a site has them: what stands on the disk, and the line to the one program that talks with them, which may be this one. */
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { askLine, keptFor, lineOf } from '../../../core/peers/line.ts';
import type { Places } from '../../../core/production.ts';
import type { Invited, Live, PeersNow } from '../../shared/peers.ts';
import { choiceOf } from './choice.ts';
import { houseOfOurs, lookInThread, type Look } from './house.ts';
import { begin as beginIroh } from './iroh.ts';
import { keeperOf } from './keeper.ts';
import { seatOf } from './seat.ts';
import type { Begin } from './transport.ts';

export interface World { places?: Places; home?: string; begin?: Begin; look?: Look; now?(): Date; random?(size: number): Uint8Array }

export function peersIn(root: string, { places = { config: process.env['GREENLIGHT_CONFIG'] || undefined }, home = homedir(), begin = beginIroh, look = lookInThread(root, places), now = () => new Date(), random = randomBytes }: World = {}) {
  const [folder, line] = [keptFor(root, home), lineOf(root, home)];
  const house = houseOfOurs({ root, places, look, now });
  const choice = choiceOf({ root, places, house });
  const seat = seatOf({ line, folder, keeper: () => keeperOf({ root, places, folder, house, begin, now, random }) });
  const ask = <T>(what: string, given: object = {}): Promise<T> => askLine<T>(line, what, given);
  const state = async (): Promise<PeersNow> => choice.now(await ask<Live>('live').catch(() => undefined));
  const deeds = {
    invite: ({ as }: { as?: string }) => ask<Invited>('invite', { as }),
    withdraw: async ({ id }: { id?: string }) => { await ask('withdraw', { id }); return state(); },
    join: ({ line: pasted, as }: { line?: string; as?: string }) => ask<{ name: string }>('join', { line: pasted, as }),
    remove: async (given: object) => { await choice.remove(given); return state(); },
    share: async (given: object) => { await choice.share(given); return state(); },
    peer: async (given: object) => choice.peer(given),
    choice: (given: object) => choice.choice(given),
    read: async (given: object) => choice.read(given),
  };
  return { state, seat, does: (what: string): what is keyof typeof deeds => Object.hasOwn(deeds, what), do: (what: keyof typeof deeds, given: object): Promise<object> => deeds[what](given) };
}
export type Peers = ReturnType<typeof peersIn>;
