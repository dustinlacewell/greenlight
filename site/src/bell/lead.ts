/** Where a row leads: to the very comment, on the page of its shot with the film at that second. What belongs to no shot has a page of its thread. Pure. */
import type { Notice } from '../../shared/notices.ts';
import type { Index } from '../film-index.ts';

export const NOTICES = '/notifications';
export const DIRECTORS_PAGE = '/director';
export const threadAt = (said: string): string => `${NOTICES}/${encodeURIComponent(said)}`;

export function leadOf({ said = '', file, second, links }: Pick<Notice, 'said' | 'file' | 'second' | 'links'>, index: Index): string {
  const shot = links.find((l) => index.shot(l));
  if (!shot) return threadAt(said);
  const asked = new URLSearchParams({ ...(file ? { v: file } : {}), ...(second === undefined ? {} : { t: String(second) }), said });
  return `/shot/${encodeURIComponent(shot)}?${asked}`;
}
