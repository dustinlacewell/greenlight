/** What the studio's own pages are given. Types only: the page takes them from here. Times are epoch milliseconds. */
import type { MediaKind } from '../../shared/types.ts';

/** One try: files written close after each other, shown by one of them. */
export interface TryMark { at: number; file: string; kind: MediaKind }

export type Keeping = 'not kept yet' | 'being kept' | 'kept';
export interface Loved { name: string; file: string; face: { path: string; mtime: number }; scene?: string; state: Keeping; part?: string }
export interface ShelfPart { id: string; name: string; proof?: string; mtime: number; scenes: string[] }
export interface Shelf { loved: Loved[]; parts: ShelfPart[]; scenes: { id: string; name: string }[] }

export interface Thesis { field: string; name: string; page: string; claim: string; seen: { bold: string; rest: string }[] }
/** The page across the fields. `cells` stand under `columns`. */
export interface Seven { title: string; columns: string[]; halls: { name: string; field?: string; cells: string[] }[]; claim: string }
export interface Theses { whole?: Seven; fields: Thesis[] }
