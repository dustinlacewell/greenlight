/** The talk of a room as the commands write it: one page for each place, under a heading for each day. */
import { turnText } from '../core/formats/talk.ts';
import { clockText } from '../core/formats/times.ts';
import { at, page, talkOf } from '../core/production.ts';
import { appendLine } from '../core/store/append.ts';
import type { Desk } from './command.ts';

/** A turn, at the end of the talk of this place. Gives the page, from the top. */
export function putInTalk({ production: p, now }: Pick<Desk, 'production' | 'now'>, place: string, who: string, words: string): string {
  const path = talkOf(p, place);
  const [day, time] = clockText(now()).split(' ');
  const heading = page(p, path).includes(`# ${day}\n`) ? '' : `# ${day}\n\n`;
  // `appendLine` ends the line; the turn brings the empty one behind it
  appendLine(at(p, path), heading + turnText({ time, who, words }).slice(0, -1));
  return path;
}
