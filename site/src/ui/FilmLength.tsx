/** How long a film is, asked for only when its picture comes near the screen. */
import { useState } from 'react';
import type { FilmInfo } from '../../shared/types.ts';
import { useFacts } from '../deck/useFacts.ts';
import { length } from './format.ts';
import { InSight } from './InSight.tsx';

export function FilmLength({ path }: { path: string }) {
  const [near, setNear] = useState(false);
  const seconds = useFacts<FilmInfo>('film', near ? path : undefined)?.seconds;
  return <InSight className="film-length" onSight={() => setNear(true)}>{seconds ? length(Math.round(seconds)) : ''}</InSight>;
}
