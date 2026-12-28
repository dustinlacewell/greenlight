export function groupBy<T>(all: Iterable<T>, key: (x: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const x of all) { const k = key(x); const have = out.get(k); if (have) have.push(x); else out.set(k, [x]); }
  return out;
}
