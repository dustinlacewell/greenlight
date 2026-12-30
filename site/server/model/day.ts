/** What waits for the patron, as the rows of the page: the rule stands in core/rules/waiting.ts. Pure. */
import { inWords, takenBack } from '../../../core/formats/answers.ts';
import { stamp } from '../../../core/formats/times.ts';
import { waitingAlone, type Choice } from '../../../core/rules/waiting.ts';
import type { Section, Waiting } from '../../shared/types.ts';
import { link } from './link.ts';
import type { Sources } from './sources.ts';

/** A choice is one row. */
const choiceRows = ({ timeline }: Sources, sections: Section[], choices: readonly Choice[]): Waiting[] => choices.filter((c) => c.isOpen).flatMap((c) => {
  // A choice of a shot is told by its scene, one of an element by its own name.
  const of = sections.flatMap((s) => s.scenes).find((x) => x.shots.some((s) => s.id === c.shot)) ?? timeline.elements.find((e) => e.id === c.shot);
  return of ? [{ type: 'choice', title: `${of.name}: ${c.options.length} to choose from`, detail: 'Mark each one.', file: c.options[0].file, thing: c.shot, ts: stamp(c.at) }] : [];
});

/** Every showing is its own row: it leaves when it is judged, when they answer it, or when a later one takes its place. */
const showingRows = (src: Sources, choices: readonly Choice[]): Waiting[] => waitingAlone(src.seen, choices).map((s) => ({
  type: 'showing', title: s.file.slice(s.file.lastIndexOf('/') + 1), detail: s.note, file: s.file, thing: link(src.timeline, { file: s.file, text: s.note })[0], ts: stamp(s.at),
}));

/** Concepts without a green light. A shot that is only planned asks nothing, and a card answered in words, with nothing picked, is answered. */
function conceptRows({ seen }: Sources, sections: Section[]): Waiting[] {
  const taken = takenBack(seen.notes.map((n) => n.spoken));
  const worded = new Set(seen.notes.filter((n) => inWords(n.spoken) && !taken.has(n.spoken)).map((n) => n.about));
  return sections.flatMap((s) => s.scenes).flatMap((c) => c.shots).filter((s) => s.state === 'concept' && !s.green && !worded.has(s.id))
    .map((s) => ({ type: 'concept', title: s.name, detail: s.line, thing: s.id, file: s.best?.path, ts: 0 }));
}

export const waiting = (src: Sources, sections: Section[], choices: readonly Choice[]): Waiting[] =>
  [...choiceRows(src, sections, choices), ...showingRows(src, choices), ...conceptRows(src, sections)];
