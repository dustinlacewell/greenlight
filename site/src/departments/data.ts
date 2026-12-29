/** The answers of the departments' doors (server/departments/answer.ts). */
import { useAsked } from '../ui/useAsked.ts';

const DOOR = '/api/departments';
export const door = {
  list: DOOR,
  room: (id: string) => `${DOOR}/${encodeURIComponent(id)}`,
  part: (id: string, part: string) => `${DOOR}/${encodeURIComponent(id)}/${part}`,
  research: `${DOOR}/research`,
  field: (field: string) => `${DOOR}/research/${encodeURIComponent(field)}`,
  /** `of`: whose it is among, where it lies on a shelf of all */
  page: (path: string, of?: string) => `${DOOR}/page?path=${encodeURIComponent(path)}${of ? `&of=${encodeURIComponent(of)}` : ''}`,
  /** a page of a work, which the studio's own door sends */
  work: (path: string) => `/api/studio/page?path=${encodeURIComponent(path)}`,
  search: (words: string, dept?: string) => `${DOOR}/search?q=${encodeURIComponent(words)}${dept ? `&in=${encodeURIComponent(dept)}` : ''}`,
};
export const useDoor = <T,>(url: string | undefined) => useAsked<T>(url);
