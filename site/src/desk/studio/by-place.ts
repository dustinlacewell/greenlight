/** Talks put together by place. `talks` come newest first; the talks with no place stand last. Pure. */
import type { StudioTalk } from '../../../shared/types.ts';

export interface PlaceTalks { key: string; title: string; talks: StudioTalk[] }

export function byPlace(talks: StudioTalk[]): PlaceTalks[] {
  const groups = new Map<string, PlaceTalks>();
  for (const t of talks) {
    const have = groups.get(t.place.key);
    if (have) have.talks.push(t);
    else groups.set(t.place.key, { ...t.place, talks: [t] });
  }
  return [...groups.values()].sort((a, b) => Number(!a.key) - Number(!b.key));
}
