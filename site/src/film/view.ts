/** What a page of a shot is given, and the mark on a picture, that the player and the note box share. */
import type { State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import type { Route } from '../route.ts';
import type { Seenness } from '../seen.ts';
import type { Steering } from '../steering.ts';

/** `typed`: the second as the patron typed it, for a film whose clock the page can't read. */
export interface Mark { file: string; second?: number; x?: number; y?: number; typed?: string }
export interface ViewProps { film: State; index: Index; route: Route; seen: Seenness; steering: Steering }
