/** The version on screen: the one the address asks for, else what the shot opened on when they came. */
import { useState } from 'react';
import type { Media, Shot, State } from '../../shared/types.ts';
import { frontOf } from '../film/front.ts';
import type { Index } from '../film-index.ts';
import { mediaOf } from '../things/file-facts.ts';

/** Held while they look: something newer that arrives meanwhile stands in the row of versions, and in front at the next visit. */
export function useFront(film: State, index: Index, shot: Shot, asked: string | null): Media | undefined {
  const [first] = useState(() => frontOf(film, shot)?.path);
  if (asked) return shot.media.find((m) => m.path === asked) ?? mediaOf(asked, index);
  return shot.media.find((m) => m.path === first) ?? frontOf(film, shot);
}
