/** What the parts of a department are called, and what stands on an empty one. */
import type { PartId } from '../../server/departments/shapes.ts';

export const PARTS: { id: PartId; name: string; empty: string }[] = [
  { id: 'who', name: 'Feed', empty: '' },
  { id: 'research', name: 'Research', empty: 'No field of research belongs to this department yet.' },
  { id: 'handbook', name: 'Handbook', empty: 'No handbook yet.' },
  { id: 'techniques', name: 'Techniques', empty: 'No techniques written down yet.' },
  { id: 'masters', name: 'Masters', empty: 'No masters studied yet.' },
  { id: 'thinking', name: 'How they think', empty: 'No notes of their thinking yet.' },
  { id: 'tools', name: 'Tools', empty: 'No tools built yet.' },
  { id: 'work', name: 'Work', empty: 'No work listed yet.' },
  { id: 'talks', name: 'Talks', empty: 'No talks yet.' },
];
/** On a phone, the page of all its parts. */
export const KEEPS = 'All they keep';
/** All that was found out, and what the list of it is called. */
export const KNOWN = 'What we know';
/** The page behind the talks. */
export const ORDERS = 'What the director ordered, and what came back';
/** "with Director, Camera and 4 more" */
export const withWhom = (others: string[]): string => (!others.length ? '' : `with ${others.length < 3 ? others.join(' and ') : `${others.slice(0, 2).join(', ')} and ${others.length - 2} more`}`);
export const partRow = (id: PartId) => PARTS.find((p) => p.id === id)!;
