/**
 * Keeps the director at the end of the line, for as many sites as call. It ends when a newer one waits to take its place,
 * or when no site has been there for a while; but never while anything is in hand.
 */
import { chmodSync, rmSync } from 'node:fs';
import { connect, createServer, type Server, type Socket } from 'node:net';
import type { Outside } from '../../../core/formats/outside.ts';
import type { Pair } from '../../shared/models.ts';
import type { Director } from './director.ts';
import { wire, type Ask, type SayMore, type Tell } from './link.ts';

export interface House { end(): void }
interface Rooms { line: string; version: string; /** it has ended */ ended?(): void; /** so long without a site, in ms */ alone?: number; /** so long nothing was in hand: between a maker's end and the turn it begins there is a moment */ calm?: number; look?: number }

/** Somebody answers there. */
const answers = (line: string): Promise<boolean> => new Promise((done) => {
  const s = connect(line, () => { s.destroy(); done(true); });
  s.on('error', () => done(false));
});
const opened = (server: Server, line: string): Promise<void> => new Promise((done, fail) => {
  server.once('error', fail);
  server.listen(line, () => { server.off('error', fail); done(); });
});

/** Fails with EADDRINUSE where the director of this production runs already. */
export async function house(one: Director, { line, version, ended = () => {}, alone = 600_000, calm = 10_000, look = 1000 }: Rooms): Promise<House> {
  const here = new Set<Socket>();
  let leaving = false;
  let over = false;
  let left = Date.now();
  let busy = Date.now();

  async function doIt({ do: what, with: given }: Ask): Promise<unknown> {
    if (what === 'say') return one.say(given[0] as string, given[1] as SayMore);
    if (what === 'answer') return one.answer(given[0] as string, given[1] as boolean, given[2] as boolean | undefined);
    if (what === 'stop') return one.stop();
    if (what === 'stopOne') return one.stopOne(given[0] as string);
    if (what === 'again') return one.again();
    if (what === 'compactAt') return one.compactAt(given[0] as number | null);
    if (what === 'compact') return one.compact();
    if (what === 'choose') return one.choose(given[0] as Pair);
    if (what === 'useAccount') return one.useAccount(given[0] as string, (given[1] as string | null | undefined) ?? undefined);
    if (what === 'useOutside') return one.useAccount(given[0] as string, undefined, given[1] as Outside);
    if (what === 'stayOnAccount') return one.stayOnAccount();
    if (what === 'leave') { leaving = true; return undefined; }
    throw new Error(`the director's program does not know "${what as string}"`);
  }
  const server = createServer((socket) => {
    here.add(socket);
    const put = wire<Ask, Tell>(socket, (ask) => {
      doIt(ask).then((done) => put({ n: ask.n, done }), (e: Error) => put({ n: ask.n, error: e.message }));
    });
    const { standing, stop } = one.listen((news) => put({ news }));
    put({ hello: { version, standing } });
    socket.on('error', () => { /* the site is gone: it says so with its end */ });
    socket.on('close', () => { stop(); here.delete(socket); left = Date.now(); });
  });
  await opened(server, line).catch(async (e: NodeJS.ErrnoException) => {
    // A socket file outlives a program that was killed; a pipe does not.
    if (e.code !== 'EADDRINUSE' || process.platform === 'win32' || await answers(line)) throw e;
    rmSync(line, { force: true });
    await opened(server, line);
  });
  if (process.platform !== 'win32') chmodSync(line, 0o600);

  function end(): void {
    if (over) return;
    over = true;
    clearInterval(watch);
    server.close();
    for (const socket of here) socket.destroy();
    one.end();
    ended();
  }
  const watch = setInterval(() => {
    const now = Date.now();
    if (!one.idle()) busy = now;
    else if (now - busy >= calm && (leaving || (!here.size && now - left > alone))) end();
  }, look);
  return { end };
}
