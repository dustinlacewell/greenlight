/** One JSON object a line, in both directions: how the broker and its clients speak (README.md has the words). */
import type { Readable } from 'node:stream';

const LONGEST = 1 << 20;

export function eachLine(from: Readable, hear: (line: string) => void): void {
  let rest = '';
  from.setEncoding('utf8');
  from.on('data', (part: string) => {
    const lines = (rest + part).split('\n');
    rest = lines.pop()!;
    if (rest.length > LONGEST) from.destroy();
    for (const line of lines) if (line.trim()) hear(line);
  });
}
export const asLine = (words: unknown): string => `${JSON.stringify(words)}\n`;
