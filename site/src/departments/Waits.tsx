/** What stands while an answer is on its way, and when none came. */
import type { Asked } from '../ui/useAsked.ts';

export function Waits({ asked, none = 'There is no such page.' }: { asked: Asked<unknown>; none?: string }) {
  if (asked.lost) return <p className="part-none">The server does not answer.</p>;
  if (asked.none) return <p className="part-none">{none}</p>;
  return <p className="part-none">Opening…</p>;
}
