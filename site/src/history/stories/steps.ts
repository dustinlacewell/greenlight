/** Which steps of a story stand in sight, where it stands, and how a step is told. Pure. */
import type { Answer, Beat, Story } from '../../../shared/history.ts';

/** The steps one can look at. */
export const seen = (s: Pick<Story, 'beats'>): Beat[] => s.beats.filter((b) => b.file && b.file.kind !== 'audio');
/** Where it stands: what was shown last or answered last, else what was made last. */
export const standsAt = (beats: Beat[]): Beat | undefined => beats.findLast((b) => b.sent || b.answers.length) ?? beats[beats.length - 1];
/** Of several answers the last with a mark, else the last. */
export const answerOf = (b: Beat): Answer | undefined => b.answers.findLast((a) => a.grade) ?? b.answers[b.answers.length - 1];
/** It was shown after their last word and has none yet. */
export const waits = (beats: Beat[]): boolean => { const last = beats.findLast((b) => b.sent || b.answers.length); return !!last?.sent && !last.answers.length; };

/** The steps that tell it in short: the first, where it stands, what they answered, what they were shown, then some of the rest, spread over the hours. */
export function keysOf(beats: Beat[], most: number): Beat[] {
  if (beats.length <= most) return beats;
  const take = new Set<Beat>([standsAt(beats)!, beats[0]]);
  const worth = [beats.filter((b) => b.answers.length), beats.filter((b) => b.sent), beats.filter((b) => b.words), beats];
  for (const some of worth) {
    const rest = some.filter((b) => !take.has(b));
    const room = most - take.size;
    if (rest.length <= room) rest.forEach((b) => take.add(b));
    else for (let i = 0; i < room; i++) take.add(rest[Math.floor(((i + 0.5) * rest.length) / room)]);
  }
  return beats.filter((b) => take.has(b));
}

/** The widest folder of its places: under it the feed and the media show all of the story. */
export const wholeOf = (s: Pick<Story, 'places'>): string => s.places.reduce((a, b) => (b.length < a.length ? b : a));

const LARGE = 4;
/** What is told large, and what stands as a card below. */
export function split(stories: Story[]): { large: Story[]; small: Story[] } {
  const large = stories.filter((s) => seen(s).length > 2).slice(0, LARGE);
  // A thin day has no long stories: then the first ones are told large as they are.
  const top = large.length ? large : stories.slice(0, 2);
  return { large: top, small: stories.filter((s) => !top.includes(s)) };
}
