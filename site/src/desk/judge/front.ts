/** Which thing stands on the screen of Judge, and which one comes after it. Pure. */
import type { Card } from '../../deck/cards.ts';

/** A card that waits, or a file that was judged before; neither where nothing was ever judged. */
export interface Front { card?: Card; file?: string }
/** What stood there: it stays when something new arrives, and also when its own answer came from elsewhere. */
export interface Held { card?: string; file?: string }
/** What the address names. `choice`: the card of a choice, also one that was answered. */
export interface Asked { file?: string; card?: string; choice?: Card }

export const fileOf = (card?: Card): string | undefined => (card && 'file' in card ? card.file : undefined);

/** `judged`: the file judged last, for when nothing waits. */
export function frontOf(left: Card[], asked: Asked, held: Held = {}, judged?: string): Front {
  const withFile = (file: string): Front => { const card = left.find((c) => fileOf(c) === file); return card ? { card } : { file }; };
  if (asked.file) return withFile(asked.file);
  if (asked.choice) return { card: asked.choice };
  const card = left.find((c) => c.key === asked.card) ?? left.find((c) => c.key === held.card);
  if (card) return { card };
  if (held.file) return withFile(held.file);
  return left[0] ? { card: left[0] } : { file: judged };
}

/** The one that comes when this one is answered: the next in the row, after the last the first; of a thing that did not wait, the first. */
export function nextOf(left: { key: string }[], from?: string): string | undefined {
  const at = left.findIndex((c) => c.key === from);
  const rest = left.filter((c) => c.key !== from);
  return (rest[at] ?? rest[0])?.key;
}

/** The key one further in the row, going round. */
export function stepped(left: { key: string }[], from: string | undefined, by: number): string | undefined {
  if (!left.length) return undefined;
  const at = left.findIndex((c) => c.key === from);
  return left[(at < 0 ? 0 : at + by + left.length) % left.length].key;
}
