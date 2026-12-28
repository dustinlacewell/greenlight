/** Asks the threads that give the long answers. There are two, so that a slow page of the studio does not hold up Now and History. */
import { forThread } from '../production.ts';
import { join } from 'node:path';
import type { Shot } from '../../shared/effort.ts';
import type { Reply } from '../read/doors.ts';
import type { Asked, Told } from './answerer.ts';
import { helper } from './helper.ts';
import type { Live } from './live.ts';
import type { Film } from './reader.ts';

const WORK = /^\/api\/(efforts?|effort-talk|card|history)(\/|$)/;
const HOUSE = /^\/api\/(departments(\/|$)|made-list$|studio)/;
export const answered = (path: string): boolean => WORK.test(path) || HOUSE.test(path);

export function answers(root: string, live: Live) {
  let film: Film | undefined;
  const thread = () => helper(join(import.meta.dirname, 'answerer.ts'), forThread(root), { first: () => (film ? [{ film } satisfies Told] : []) });
  const [work, house] = [thread(), thread()];
  const tell = (told: Told) => { work.tell(told); house.tell(told); };
  live.follow((news) => {
    if (!('film' in news)) return;
    film = news.film;
    tell({ film });
  });
  return {
    async at(url: URL): Promise<Reply> {
      await live.film();
      return (WORK.test(url.pathname) ? work : house).ask<Reply>({ address: url.href } satisfies Asked);
    },
    /** The picture on top of a past day's page, where that day has been read already. */
    topOf: (day: string): Promise<Shot | undefined> => work.ask({ topOf: day } satisfies Asked),
    /** After something was written, the next one who asks sees it. */
    forget: () => tell('forget'),
    stop() { work.stop(); house.stop(); },
  };
}
export type Answers = ReturnType<typeof answers>;
