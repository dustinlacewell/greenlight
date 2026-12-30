/** What was said about a shot, as its page reads it. Pure. */
import { PATRON } from '../../../core/formats/feed.ts';
import { saidIn, type Said, type Thread } from '../../shared/threads.ts';

/** Something said about one second. */
export interface Spoken { id: string; thread: string; who: string; second: number; words: string }

/** What the owner said out of their own box, and what they were shown, stands alone here, the newest first; elsewhere it stands beneath the film it is about. What answers it goes along. */
export function postsOf(threads: Thread[]): Thread[] {
  const alone = (s: Said) => !s.to && (s.showing || (s.who === PATRON && !!s.entry));
  return threads.flatMap((t) => {
    const heads = t.rest.filter(alone);
    if (!heads.length) return [t];
    const all = new Map(t.rest.map((s) => [s.id, s]));
    const headOf = (s: Said): string | undefined => {
      const seen = new Set<string>();
      for (let at: Said | undefined = s; at && !seen.has(at.id); at = at.to ? all.get(at.to) : undefined) { if (alone(at)) return at.id; seen.add(at.id); }
    };
    const beneath = (id?: string) => t.rest.filter((s) => s.id !== id && headOf(s) === id);
    return [{ ...t, rest: beneath() }, ...heads.map((first): Thread => ({ ...t, id: first.id, kind: undefined, first, rest: beneath(first.id) }))];
  }).sort((a, b) => b.first.ts - a.first.ts);
}

export const about = (posts: Thread[], file: string | undefined): Thread[] => posts.filter((t) => t.file === file);
export const spokenAt = (posts: Thread[], file: string | undefined): Spoken[] =>
  about(posts, file).flatMap((t) => saidIn(t).flatMap((s) => (s.second === undefined ? [] : [{ id: s.id, thread: t.id, who: s.who, second: s.second, words: s.words }])));
