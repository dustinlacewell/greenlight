/** What came of a verdict: which answer it is, and the film that shows it. Pure. */
import type { Choice, Entry, Waiting } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import { kindOfPath } from '../shot/kind.ts';
import { shownSince } from './shown-since.ts';

/** The same answer keeps its name when verdicts are added around it; a rewritten one is another answer. */
export const answerKey = (e: Entry) => `came:${e.file ?? e.title}:${e.when}`;

/**
 * The newest film of the same thing that was shown after their words. `choice`: it is one of the options of a choice
 * that still waits, and that opens as a whole. Words about the film as a whole name no film.
 */
export function clipAfter(e: Entry, index: Index, choices: Choice[], waiting: Waiting[]): { file: string; choice?: string } | undefined {
  const about = new Set(e.links.flatMap((id) => [...(index.within(id) ?? [])]));
  const films = index.talk('film').filter((x) => x.file !== e.file && !!x.file && kindOfPath(x.file) === 'video');
  const found = shownSince(e, films, about)?.file;
  if (!found) return undefined;
  const choice = choices.find((c) => c.options.some((o) => o.media.path === found)
    && waiting.some((w) => w.type === 'choice' && w.thing === c.thing));
  return { file: found, choice: choice?.thing };
}
