/** A net in the memory of the test, behind the same seam as Iroh: who has the secret answers to its key. */
import { createHash } from 'node:crypto';
import type { Begin, Link, Stream, Transport } from '../../server/peers/transport.ts';

export const publicOf = (secret: Uint8Array): string => createHash('sha256').update('public').update(secret).digest('hex');

function pipe() {
  const pieces: Uint8Array[] = [];
  let [ended, broken] = [false, false];
  let wake = (): void => {};
  return {
    async read(most: number): Promise<Uint8Array> {
      while (!pieces.length && !ended && !broken) await new Promise<void>((done) => { wake = done; });
      if (broken) throw new Error('raw words of the library');
      const piece = pieces.shift();
      if (!piece) return new Uint8Array();
      if (piece.length > most) pieces.unshift(piece.subarray(most));
      return piece.subarray(0, most);
    },
    write(data: Uint8Array): void { if (broken) throw new Error('raw words of the library'); pieces.push(new Uint8Array(data)); wake(); },
    end(): void { ended = true; wake(); },
    break(): void { broken = true; wake(); },
  };
}

export function net() {
  const homes = new Map<string, (link: Link) => void>();
  const links = new Map<string, Set<() => void>>();
  /** every byte that went over it */
  const heard: Buffer[] = [];
  function pair(a: string, b: string): [Link, Link] {
    let over = false;
    let close!: () => void;
    const closed = new Promise<void>((done) => { close = done; });
    const waits: Record<string, { queue: Stream[]; wake(): void }> = { [a]: { queue: [], wake() {} }, [b]: { queue: [], wake() {} } };
    const pipes: ReturnType<typeof pipe>[] = [];
    const end = (): void => { over = true; close(); for (const one of pipes) one.break(); waits[a].wake(); waits[b].wake(); };
    const side = (me: string, other: string): Link => ({
      key: other, closed, close: end,
      async open() {
        if (over) throw new Error('raw words of the library');
        const [there, back] = [pipe(), pipe()];
        pipes.push(there, back);
        const stream = (out: typeof there, back_: typeof there): Stream => ({
          read: (most) => back_.read(most), write: async (data) => { heard.push(Buffer.from(data)); out.write(data); }, finish: async () => out.end(), stop: () => { out.break(); back_.break(); },
        });
        waits[other].queue.push(stream(back, there));
        waits[other].wake();
        return stream(there, back);
      },
      async accept() {
        const mine = waits[me];
        while (!mine.queue.length && !over) await new Promise<void>((done) => { const before = mine.wake; mine.wake = () => { before(); done(); }; });
        return over ? undefined : mine.queue.shift();
      },
    });
    for (const key of [a, b]) links.set(key, (links.get(key) ?? new Set()).add(end));
    return [side(a, b), side(b, a)];
  }
  const connect = async (from: string, to: string): Promise<Link> => {
    const come = homes.get(to);
    if (!come) throw new Error('raw words of the library');
    const [mine, theirs] = pair(from, to);
    come(theirs);
    return mine;
  };
  const begin: Begin = async (secret): Promise<Transport> => {
    const key = publicOf(secret);
    return {
      key, connect: (to) => connect(key, to), listen: (come) => { homes.set(key, come); },
      close: () => { homes.delete(key); for (const end of links.get(key) ?? []) end(); links.delete(key); },
    };
  };
  return { begin, connect, heard, isUp: (key: string): boolean => homes.has(key), answerFor: (key: string, come: (link: Link) => void) => homes.set(key, come) };
}
