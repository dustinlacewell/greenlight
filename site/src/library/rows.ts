/** What lies in the Library: one row each, a name and one sentence. Pure. */
import type { IconName } from '../deck/icons.tsx';
import { RESEARCH } from '../departments/address.ts';
import { production } from '../production.ts';
import { OWNED, TALKS } from '../desk/studio/address.ts';

export interface Shelf { to: string; name: string; icon: IconName; says: string }

export const SHELVES: Shelf[] = [
  { to: '/hearts', name: 'What you love', icon: 'heart', says: 'Every picture, film and sound you gave a heart.' },
  { to: '/words', name: 'Your words', icon: 'words', says: 'Everything you said, and beside each what came of it.' },
  { to: '/words/showed', name: 'What you showed us', icon: 'eye', says: 'The pictures and links you brought, and what we took from them.' },
  ...(production.bets ? [{ to: '/words/eye', name: 'Do they know your eye?', icon: 'check', says: 'What the crew bet you would choose, and how often it was right.' } as const] : []),
  { to: '/film/made', name: 'How it was made', icon: 'made', says: 'For each shot, the steps and the pictures on the way to it.' },
  { to: OWNED, name: 'What we own', icon: 'deck', says: 'The tools, places, stones and sounds we have built and can use again.' },
  { to: RESEARCH, name: 'What we know', icon: 'tree', says: 'What we looked up about nature, music and film, with where it comes from.' },
  { to: TALKS, name: 'All talks', icon: 'queue', says: 'Every conversation between the director and the makers, day by day.' },
];
