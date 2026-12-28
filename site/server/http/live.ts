/** Holds the film as it was last read, in a thread of its own (reader.ts), and tells the open pages when it changed. */
import { forThread } from '../production.ts';
import { join } from 'node:path';
import type { ServerResponse } from 'node:http';
import { helper } from './helper.ts';
import type { Film, News, Part } from './reader.ts';

export function live(root: string) {
  const pages = new Set<ServerResponse>();
  const hearers = new Set<(news: News) => void>();
  let held: Film | undefined;
  let coming: Promise<void> | undefined;
  let started = false;
  const told = () => `data: ${held?.first.version} ${held?.words.version}\n\n`;
  const reader = helper(join(import.meta.dirname, 'reader.ts'), forThread(root), {
    first: () => (started ? ['start'] : []),
    always: () => started,
    hear(news: News) {
      if ('film' in news) {
        held = news.film;
        for (const res of pages) res.write(told());
      }
      for (const hear of hearers) hear(news);
    },
  });
  /** Reads the film as it is now; what changed has been told when this is done. */
  const build = (): Promise<void> => reader.ask<void>('read').catch((e) => console.error('could not read the film:', (e as Error).message));
  /** The film as it was last read; only the very first has to be waited for. */
  async function film(): Promise<Film | undefined> {
    if (!held) await (coming ??= build().finally(() => { coming = undefined; }));
    return held;
  }
  return {
    film,
    async part(name: 'first' | 'words'): Promise<Part | undefined> { return (await film())?.[name]; },
    build,
    /** `hear` is called with each new reading, and with what is there already. */
    follow(hear: (news: News) => void): void {
      hearers.add(hear);
      if (held) hear({ film: held });
    },
    async listen(res: ServerResponse) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
      res.on('close', () => pages.delete(res));
      await film();
      if (res.destroyed) return;
      res.write(told());
      pages.add(res);
    },
    start() {
      started = true;
      if (!reader.begin()) reader.tell('start');
      // A tunnel cuts a silent line after some 100 s.
      const beat = setInterval(() => { for (const res of pages) res.write(': still here\n\n'); }, 25_000);
      return () => {
        started = false;
        clearInterval(beat);
        reader.stop();
        for (const res of pages) res.end();
      };
    },
  };
}
export type Live = ReturnType<typeof live>;
