/**
 * The line of this computer to the one program that talks with the peers of a production: one question of JSON for each
 * connection, over a named pipe (Windows) or a socket file, which no web page can reach (docs/formats/peers.md). A command and
 * the site may be of different versions, so this form may only grow.
 */
import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, rmSync } from 'node:fs';
import { connect, createServer, type Socket } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { real } from '../production.ts';
import { Refused } from '../refused.ts';
import { asHere } from '../store/files.ts';

/** What the command asks for. The site asks for more: server/peers/deeds.ts. */
export interface Asked {
  invite: { given: { as?: string }; answer: { line: string; until: string } };
  join: { given: { line: string; as?: string }; answer: { name: string } };
  /** looks at its shelf now; `soft`: not where it was away a moment ago */
  look: { given: { peer: string; soft?: boolean }; answer: object };
  /** a file lies in our cache then, checked against its mark */
  file: { given: { peer: string; mark: string }; answer: { path: string } };
}

const markOf = (root: string): string => createHash('sha256').update(asHere(real(root))).digest('hex').slice(0, 16);
/** Our key and our open invitations: outside of every production and repository. */
export const keptFor = (root: string, home = homedir()): string => join(home, '.greenlight', 'peers', markOf(root));
export const lineOf = (root: string, home = homedir(), system = process.platform): string =>
  (system === 'win32' ? `\\\\.\\pipe\\greenlight-peers-${markOf(root)}` : join(keptFor(root, home), 'line'));

/** Nobody holds the line. */
export class NobodyThere extends Refused {
  constructor() { super("Greenlight's site does not run for this production, and only it talks with peers over the network. Start it: pnpm start in site/"); }
}
const MOST_LINE = 1_000_000;

function lineFrom(socket: Socket): Promise<string> {
  return new Promise((done, fail) => {
    let text = '';
    socket.setEncoding('utf8');
    socket.on('data', (piece: string) => {
      text += piece;
      const end = text.indexOf('\n');
      if (end >= 0) done(text.slice(0, end));
      else if (text.length > MOST_LINE) { socket.destroy(); fail(new Error('too long')); }
    });
    socket.on('error', fail);
    socket.on('close', () => fail(new Error('the line broke')));
  });
}

/** Whoever answers keeps every question within its own time. */
export async function askLine<T>(line: string, what: string, given: object): Promise<T> {
  const socket = connect(line);
  try {
    await new Promise<void>((done, fail) => { socket.once('connect', done); socket.once('error', () => fail(new NobodyThere())); });
    const answer = lineFrom(socket);
    socket.write(`${JSON.stringify({ do: what, with: given })}\n`);
    const { done, error } = JSON.parse(await answer.catch(() => { throw new NobodyThere(); })) as { done?: T; error?: string };
    if (error !== undefined) throw new Refused(error);
    return done as T;
  } finally { socket.destroy(); }
}

/** Only one program at a time can hold a line. */
export function answerLine(line: string, answer: (what: string, given: unknown) => Promise<unknown>): Promise<{ close(): void }> {
  const isFile = !line.startsWith('\\\\');
  // Who comes here holds the lock, so a socket file that lies there belongs to nobody any more.
  if (isFile) { mkdirSync(join(line, '..'), { recursive: true, mode: 0o700 }); rmSync(line, { force: true }); }
  const open = new Set<Socket>();
  const server = createServer((socket) => {
    open.add(socket);
    socket.on('close', () => open.delete(socket));
    void lineFrom(socket).then(async (text) => {
      const { do: what, with: given } = JSON.parse(text) as { do: string; with: unknown };
      const said = await answer(what, given).then((done) => ({ done: done ?? {} }), (e: Error) => ({ error: e instanceof Refused ? e.message : 'something went wrong on the server' }));
      if (socket.writable) socket.end(`${JSON.stringify(said)}\n`);
    }).catch(() => socket.destroy());
  });
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(line, () => {
      if (isFile) chmodSync(line, 0o600);
      done({ close: () => { server.close(); for (const socket of open) socket.destroy(); } });
    });
  });
}
