/** What a shot's page stands on: the version on screen, and a choice that waits. */
import { useCallback } from 'react';
import type { Shot, State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import { go, type Route } from '../route.ts';
import { useFront } from './useFront.ts';

export function useShotView(film: State, index: Index, route: Route, shot: Shot, onMark: (m?: undefined) => void) {
  const scene = index.sceneOf(shot.id)!;
  // Only a choice that still waits is offered: an answered one offers nothing.
  const offer = film.waiting.some((w) => w.type === 'choice' && w.thing === shot.id) ? film.choices.find((c) => c.thing === shot.id) : undefined;
  const media = useFront(film, index, shot, route.query.get('v'));
  const choose = useCallback((path: string) => {
    onMark(undefined);
    go(`/shot/${encodeURIComponent(shot.id)}?v=${encodeURIComponent(path)}`, true);
  }, [shot.id, onMark]);
  /** the second a link asked for */
  const asked = route.query.get('t');
  return { scene, offer, media, choose, ...(asked ? { at: Number(asked) || 0 } : {}) };
}
