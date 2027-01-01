/** The doors of the page of the peers: /api/peers/… (shared/peers.ts). Who may pass is asked as at the director's door: an invite lets another computer read here. */
import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { TOKEN_HEADER } from '../../shared/director.ts';
import { Refused } from '../../../core/refused.ts';
import { mayNot } from '../director/may.ts';
import type { Peers } from '../peers/peers.ts';
import { production } from '../production.ts';
import { body } from './api.ts';
import type { Visitor } from './director.ts';
import * as send from './send.ts';

const PATH = '/api/peers/';
export const isPeers = (path: string): boolean => path.startsWith(PATH);

export function peersDoor(peers: Peers) {
  /** One for each start of the site: a page that has it was given it by this very server. */
  const right = randomBytes(32).toString('hex');
  return {
    begin(): void { if (!production.readonly) peers.seat.begin(); },
    end(): void { peers.seat.end(); },
    async handle(req: IncomingMessage, res: ServerResponse, url: URL, visitor: Visitor): Promise<void> {
      const writes = req.method === 'POST';
      const why = mayNot({ ...visitor, writes, readonly: production.readonly, from: req.headers['sec-fetch-site'] as string | undefined, token: req.headers[TOKEN_HEADER] as string | undefined, right, door: 'the page of the peers' });
      if (why) return void send.json(req, res, { error: `refused: ${why}` }, 403);
      const what = url.pathname.slice(PATH.length);
      try {
        if (!writes && what === 'state') return void send.json(req, res, { ...await peers.state(), token: right });
        if (!writes || !peers.does(what)) return void send.json(req, res, { error: 'no such door' }, 404);
        send.json(req, res, await peers.do(what, await body(req, 200_000) ?? {}));
      } catch (e) {
        const refused = e instanceof Refused;
        if (!refused) console.error('the peers:', (e as Error).message);
        send.json(req, res, { error: refused ? e.message : 'something went wrong on the server' }, refused ? 400 : 500);
      }
    },
  };
}
export type PeersDoor = ReturnType<typeof peersDoor>;
