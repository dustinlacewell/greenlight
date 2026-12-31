/** How the departments are called, by their ids. `wanted`: not asked for before that. */
import { useMemo } from 'react';
import type { AllRooms, Pic } from '../../server/departments/shapes.ts';
import { door, useDoor } from './data.ts';

export function useNames(wanted = true): Record<string, string> {
  const { got } = useDoor<{ rows: { id: string; name: string }[] }>(wanted ? door.list : undefined);
  return useMemo(() => Object.fromEntries((got?.rows ?? []).map((d) => [d.id, d.name])), [got]);
}
/** Its own small picture, if it was given one. */
export const useFace = (id?: string): Pic | undefined => useDoor<AllRooms>(id ? door.list : undefined).got?.rows.find((d) => d.id === id)?.face;
