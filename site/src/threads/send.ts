/** Where an answer goes: under a post it is a comment in the piece's feed; to the patron's own words and to what was shown it is a note. Pure. */
import { quoted, type Said, type Thread } from '../../shared/threads.ts';
import { ID } from '../../shared/folders.ts';
import { replyHead } from '../../shared/said.ts';

export interface Answer { words: string; second?: number; pictures: string[] }

export function letterOf(thread: Thread, to: Said, { words, second, pictures }: Answer): { door: 'comment' | 'note'; body: object } {
  if (thread.post && !to.entry && !to.showing) {
    return { door: 'comment', body: { of: thread.post, to: to.id === thread.first.id ? undefined : to.id, words, at: second, pictures } };
  }
  const head = to.entry?.when ? replyHead(to.entry.when, quoted(to.words)) : '';
  const about = to.entry?.note?.on ?? thread.links[0] ?? 'film';
  return { door: 'note', body: { id: ID.test(about) ? about : 'film', words: words.trim() ? head + words : head.replace(/: $/, ''), second, file: thread.file, named: !!thread.file, pictures } };
}
