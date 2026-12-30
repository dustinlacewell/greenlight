/** How the departments are called, by their ids. `wanted`: not asked for before that. */
import { useMemo } from 'react';
import { door, useDoor } from './data.ts';

export function useNames(wanted = true): Record<string, string> {
  const { got } = useDoor<{ rows: { id: string; name: string }[] }>(wanted ? door.list : undefined);
  return useMemo(() => Object.fromEntries((got?.rows ?? []).map((d) => [d.id, d.name])), [got]);
}
