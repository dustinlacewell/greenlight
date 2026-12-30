/** Where a row leads: to the very comment, on the page of its shot with the film at that second, else on a page of the thread. Pure. */
import type { Notice } from '../../shared/notices.ts';
import type { Index } from '../film-index.ts';

export const NOTICES = '/notifications';
export const DIRECTORS_PAGE = '/director';
export const isDirectors = ({ ring }: Pick<Notice, 'ring'>): boolean => ring === 'message' || ring === 'asks';
export const threadAt = (said: string): string => `${NOTICES}/${encodeURIComponent(said)}`;

export function leadOf({ said = '', file, second, links }: Pick<Notice, 'said' | 'file' | 'second' | 'links'>, index: Index): string {
  const shot = links.find((l) => index.shot(l));
  if (!shot || (file && !index.shot(shot)!.media.some((m) => m.path === file))) return threadAt(said);
  const asked = new URLSearchParams({ ...(file ? { v: file } : {}), ...(second === undefined ? {} : { t: String(second) }), said });
  return `/shot/${encodeURIComponent(shot)}?${asked}`;
}

/** How many messages of the director's they have not seen: each one counts, also where the bell folds several into a row. */
export const unreadMessages = (rows: Notice[]): number =>
  rows.filter((n) => n.unread && isDirectors(n)).reduce((sum, n) => sum + n.count, 0);
