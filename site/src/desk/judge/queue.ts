/** The row of what waits for their word: what each asks, and which one stands in front. Pure. */
import type { Grade } from '../../../shared/types.ts';
import type { Card } from '../../deck/cards.ts';
import { plain } from '../../ui/words.ts';

type Shown = Extract<Card, { type: 'film' | 'picture' | 'sound' }>;
const isShown = (c: Card): c is Shown => c.type === 'film' || c.type === 'picture' || c.type === 'sound';
const A = { film: 'A film', picture: 'A picture', sound: 'A sound' } as const;
const firstSentence = (note: string) => plain(note.replace(/^\([^)]*\)\s*/, '').match(/^.*?(?:[.!?](?=\s|$)|$)/s)![0].trim());

/**
 * What tells a card apart from the others of its name: "A film", "A picture"; two of one kind by the first sentence each
 * was shown with, and where that is the same or missing, by its number.
 */
function apart(card: Shown, cards: Card[]): string | undefined {
  const named = cards.filter(isShown).filter((c) => c.title === card.title);
  if (named.length < 2) return undefined;
  const alike = named.filter((c) => c.type === card.type);
  if (alike.length < 2) return A[card.type];
  const said = firstSentence(card.note);
  if (said && alike.filter((c) => firstSentence(c.note) === said).length < 2) return said;
  return `${A[card.type]}, ${alike.findIndex((c) => c.key === card.key) + 1} of ${alike.length}`;
}

/** The few words of a row. `cards`: the whole row of what waits. */
export const askedOf = (card: Card, cards: Card[] = []): string => (card.type === 'choice' ? `Pick among ${card.options.length}`
  : card.type === 'idea' ? 'Make it?' : card.type === 'question' ? 'A question' : apart(card, cards) ?? 'How is it?');

/** What is asked about a thing that was shown, and what they said of it before. */
export const askAbout = (worn?: Grade, asked = 'How is this one?'): string => (worn ? `You said ${worn}. Still so?` : asked);

/** The head of the main panel. `worn`: the mark a film wears already. */
export const questionOf = (card: Card, worn?: Grade): string => (card.type === 'choice' ? 'Which of these are good?'
  : card.type === 'idea' ? 'Shall we make this?' : card.type === 'question' ? 'We ask you'
    : askAbout(worn, card.type === 'sound' ? 'How does this sound?' : undefined));

/** The one asked for; else the one that stood in front, so that nothing new slides in under their hand; else the first. */
export const frontOf = <T extends { key: string }>(left: T[], asked?: string | null, held?: string): T | undefined =>
  left.find((c) => c.key === asked) ?? left.find((c) => c.key === held) ?? left[0];

/** The key one row further, going round. */
export function stepped(left: { key: string }[], from: string, by: number): string | undefined {
  if (!left.length) return undefined;
  const at = left.findIndex((c) => c.key === from);
  return left[(Math.max(0, at) + by + left.length) % left.length].key;
}
