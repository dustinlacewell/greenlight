/** The addresses of History: the days, a day, its media, and what is opened of it. What is chosen and what is open stand in the address, so Back works and a link can be sent. Pure. */
import { saidKey } from '../../shared/history.ts';
import type { MediaKind } from '../../shared/types.ts';
import type { Route } from '../route.ts';

export const HISTORY = '/history';

export interface At {
  day?: string;
  media?: boolean;
  /** all of it in its order */
  hours?: boolean;
  /** the story of one shot, alone */
  story?: string;
  /** a shot or a scene, and a department */
  shot?: string;
  dept?: string;
  kind?: MediaKind;
  /** the tries stand among the media too */
  tries?: boolean;
  /** the row that is open, and the message of its talk that is meant */
  row?: string;
  message?: number;
}

const quiet = (value: string) => encodeURIComponent(value).replaceAll('%2F', '/').replaceAll('%3A', ':').replaceAll('%40', '@').replaceAll('%20', '+');

export function historyAt({ day, media, hours, story, shot, dept, kind, tries, row, message }: At = {}): string {
  const path = [HISTORY, ...(day ? [day] : []), ...(day && media ? ['media'] : day && hours ? ['hours'] : [])].join('/');
  const asked = Object.entries({ story, shot, dept, kind, tries: tries ? 'yes' : undefined, row, at: message === undefined ? undefined : String(message) }).filter((e): e is [string, string] => !!e[1]);
  return asked.length ? `${path}?${asked.map(([k, v]) => `${k}=${quiet(v)}`).join('&')}` : path;
}

const KINDS = ['image', 'video', 'audio'];
export function readAt({ id, part, query }: Pick<Route, 'id' | 'part' | 'query'>): At {
  const [kind, message] = [query.get('kind') ?? '', query.get('at')];
  return {
    day: id || undefined, media: part === 'media' || undefined, hours: part === 'hours' || undefined, story: query.get('story') || undefined, shot: query.get('shot') || undefined, dept: query.get('dept') || undefined,
    kind: KINDS.includes(kind) ? (kind as MediaKind) : undefined, tries: query.has('tries') || undefined, row: query.get('row') || undefined, message: message && /^\d+$/.test(message) ? +message : undefined,
  };
}

/** Something they said, on its day. */
export const saidAt = (day: string, entry: string): string => historyAt({ day, row: saidKey(entry) });

export type Tab = 'day' | 'hours' | 'media';
/** What stands in the day's panel. A shot or a department is chosen among the hours. */
export const tabOf = (at: At): Tab => (at.media ? 'media' : at.hours || at.shot || at.dept ? 'hours' : 'day');
