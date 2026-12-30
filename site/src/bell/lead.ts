/** Where a row leads: to the very comment, on the page of its shot or element with the film at that second. What belongs to neither has a page of its thread. Pure. */
import type { Notice } from '../../shared/notices.ts';
import type { Index } from '../film-index.ts';

export const NOTICES = '/notifications';
export const DIRECTORS_PAGE = '/director';
export const threadAt = (said: string): string => `${NOTICES}/${encodeURIComponent(said)}`;

export function leadOf({ said = '', file, second, links }: Pick<Notice, 'said' | 'file' | 'second' | 'links'>, index: Index): string {
  // A shot wins where the words are linked with an element too.
  const on = links.find((l) => index.shot(l)) ?? links.find((l) => index.element(l));
  if (!on) return threadAt(said);
  const asked = new URLSearchParams({ ...(file ? { v: file } : {}), ...(second === undefined ? {} : { t: String(second) }), said });
  return `${index.href(on)}?${asked}`;
}
