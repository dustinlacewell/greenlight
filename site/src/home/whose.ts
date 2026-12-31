/** Whose feed it is: Home's own holds everything, a department's only what is of it. Pure. */
import type { Thread } from '../../shared/threads.ts';
import { homeFrom } from './address.ts';

export interface FeedOf {
  /** a department */
  of?: string;
  /** the threads that stand in it; without it all of them */
  has?: (thread: Thread) => boolean;
  /** its address, and from a day on */
  at: (day?: string) => string;
  /** what stands in it while it is empty */
  none: string;
}
export const HOME_FEED: FeedOf = { at: homeFrom, none: 'Nothing has happened yet. What the crew makes, and what you say, will stand here.' };
