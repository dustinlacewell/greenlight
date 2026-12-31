/** The talk of a room as everybody writes it: one page for each place, under a heading for each day. */
import { turnText } from '../formats/talk.ts';
import { clockText } from '../formats/times.ts';
import { appendLine } from './append.ts';
import { read } from './files.ts';

/** A turn, at the end of the talk at `path`. */
export function addTurn(path: string, now: Date, who: string, words: string): void {
  const [day, time] = clockText(now).split(' ');
  const heading = read(path).includes(`# ${day}\n`) ? '' : `# ${day}\n\n`;
  // `appendLine` ends the line; the turn brings the empty one behind it
  appendLine(path, heading + turnText({ time, who, words }).slice(0, -1));
}
