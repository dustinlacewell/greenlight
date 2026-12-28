/** The crew's words, said plainly to the patron. Pure. */
import { hours } from './format.ts';

const STATE: Record<string, string> = { concept: 'idea', test: 'early test', 'in hand': 'now' };
export const stateWords = (state: string) => STATE[state] ?? state;

/** The state of a shot or a scene at the desk, where it wears no mark of theirs. */
export const STANDING = { waits: 'waits for you', making: 'being made', none: 'no film yet', film: 'has a film', dropped: 'dropped' } as const;

const CREW: [RegExp, string][] = [
  [/\blook[- ]backs?\b/gi, 'notes'], [/\bbeats\b/gi, 'moments'], [/\bbeat\b/gi, 'moment'], [/\bstock\b/gi, 'ready-made'],
  [/\bhandouts?\b/gi, 'brief'], [/\bgates?\b/gi, 'check'], [/\bdailies\b/gi, 'showing'],
];
/** A line the crew wrote for itself, with our workshop's words swapped for common ones, and its hours as they read them. */
export const plain = (line: string) => hours(CREW.reduce((t, [from, to]) => t.replace(from, to), line));

/** Pages of the crew's that the site cannot make out. It is the crew's matter: nobody has to press or read anything. */
export const unreadWords = (unread: string[]): string => `${unread.length} ${unread.length === 1 ? 'page' : 'pages'} can’t be shown`;
