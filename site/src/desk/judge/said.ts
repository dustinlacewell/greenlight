/** What the owner said before about the thing in front, with what answers it. Pure. */
import { PATRON } from '../../../../core/formats/feed.ts';
import { saidIn, type Thread } from '../../../shared/threads.ts';

/** Of the whole film only what is about it, or about this very file. */
export const saidBefore = (posts: Thread[], thing: string, file?: string): Thread[] =>
  posts.filter((t) => saidIn(t).some((s) => s.who === PATRON) && (thing !== 'film' || (!!file && t.file === file) || t.links.includes('film')));
