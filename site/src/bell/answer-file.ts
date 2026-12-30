/** The film an answer brings: the first one its words name that is a version of a shot or an element, and not the one the thread is about. Pure. */
import type { Notice } from '../../shared/notices.ts';
import type { Index } from '../film-index.ts';

const NAMES = /[\w./\\-]*\w\.(?:mp4|webm|mov|png|jpe?g|webp|wav|mp3)\b/gi;

export interface Brought { path: string; /** the shot or the element it is a version of */ on: string }

export function broughtBy({ ring, words, file, links }: Pick<Notice, 'ring' | 'words' | 'file' | 'links'>, index: Index): Brought | undefined {
  if (ring === 'waits') return undefined;
  const all = [...index.shots, ...index.elements];
  // Two may have a film of the same name: the one that is spoken of comes first.
  const first = [...all.filter((one) => links.includes(one.id)), ...all];
  for (const [said] of words.matchAll(NAMES)) {
    const name = said.replaceAll('\\', '/').replace(/^\.?\//, '');
    for (const one of first) {
      const path = one.media.find((m) => m.path === name || m.path.endsWith(`/${name}`))?.path;
      if (path && path !== file) return { path, on: one.id };
      if (path) break;
    }
  }
  return undefined;
}
