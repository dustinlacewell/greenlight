/** Who speaks, as the patron reads it. Pure. */
import { PATRON } from '../../../core/formats/feed.ts';
import { DIRECTOR, type Thread } from '../../shared/threads.ts';

/** "smoke-meets-walls" is "Smoke meets walls". */
const named = (job: string): string => job.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const nameOfWho = (who: string): string => (who === PATRON ? 'You' : who === DIRECTOR ? 'The director' : named(who));

/** The one or two letters in the circle beside a name. */
export function letters(who: string): string {
  const words = nameOfWho(who).replace(/^The /, '').split(' ').filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0]?.slice(0, 1) ?? '').toUpperCase();
}

const KINDS: Record<string, string> = { previz: 'a rough version', test: 'a test', study: 'a study', question: 'a question', take: 'a clip' };
/** What a post says under its maker's name. */
export const didWhat = (kind?: string): string => (kind === 'question' ? 'asks' : `put up ${KINDS[kind ?? ''] ?? 'something'}`);
/** The same for a whole thread; words of the patron's own need no such line. */
export const didOf = ({ first, kind }: Pick<Thread, 'first' | 'kind'>): string | undefined => (first.who === PATRON ? undefined : first.showing ? 'showed it to you' : didWhat(kind));
