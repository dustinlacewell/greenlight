/**
 * The pages that read much of the disk: the first asking reads it, later ones are answered at once from what was read,
 * and an answer that has grown old is read anew behind their back.
 */
const FRESH = 5000;
const held = new Map<string, { at: number; value: unknown; reading?: boolean }>();

export function warm<T>(key: string, make: () => T, now: () => number = Date.now): T {
  const have = held.get(key);
  if (!have) {
    const value = make();
    held.set(key, { at: now(), value });
    return value;
  }
  if (!have.reading && now() - have.at >= FRESH) {
    have.reading = true;
    setImmediate(() => {
      try { held.set(key, { value: make(), at: now() }); } catch (e) { console.error(e); have.reading = false; }
    });
  }
  return have.value as T;
}
