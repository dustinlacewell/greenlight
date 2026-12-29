/** What has the same key, together, in the order it came. */
export function grouped<T>(all: T[], key: (one: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const one of all) {
    const k = key(one);
    const there = out.get(k);
    if (there) there.push(one); else out.set(k, [one]);
  }
  return out;
}
