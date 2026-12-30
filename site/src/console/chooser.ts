/** Which one of a list a key of the keyboard goes to: one on, one back, the ends, or the next that begins with a letter. Pure. */
export function stepIn(key: string, at: number, words: readonly string[]): number | undefined {
  const last = words.length - 1;
  if (key === 'ArrowDown') return Math.min(last, at + 1);
  if (key === 'ArrowUp') return Math.max(0, at - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  if (key.length !== 1 || !/\S/.test(key)) return undefined;
  const next = words.map((_, i) => (at + 1 + i) % words.length).find((i) => words[i].toLowerCase().startsWith(key.toLowerCase()));
  return next;
}
