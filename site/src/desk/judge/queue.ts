/** The row of what waits for their word: what each asks. Pure. */
import type { Grade } from '../../../../core/formats/verdicts.ts';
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

/** What is asked of one that came alone. */
const ASK = 'How is it?';

/** The few words of a card in the row. `cards`: the whole row of what waits. */
export const askedOf = (card: Card, cards: Card[] = []): string => (card.type === 'choice' ? `Pick among ${card.options.length}`
  : card.type === 'idea' ? 'Make it?' : card.type === 'question' ? 'A question' : apart(card, cards) ?? ASK);
/** Under its card on the shelf: nothing, where it is asked as every one is. */
export const lineOf = (card: Card, cards: Card[]): string | undefined => { const asked = askedOf(card, cards); return asked === ASK ? undefined : asked; };

/** What is asked about a thing that was shown, and what they said of it before. */
export const askAbout = (worn?: Grade): string => (worn ? `You said ${worn}. Still so?` : ASK);

/** Beside the picture. `worn`: the mark a film wears already. */
export const questionOf = (card: Card, worn?: Grade): string => (card.type === 'choice' ? 'Pick one' : card.type === 'idea' ? 'Make it?'
  : card.type === 'question' ? (card.media ? card.title : 'Which one?') : askAbout(worn));
