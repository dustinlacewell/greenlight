/**
 * An answer that takes some reading: the first asking waits for it, later ones have it at once, and one that has grown
 * old is read anew behind their back. Two who ask together wait for one reading.
 */
import { createHash } from 'node:crypto';

export interface Part { body: string; version: string }
interface Held<T> { at: number; value?: T; reading?: Promise<T> }

export function keeper<T>(fresh: number, most = 400, now: () => number = Date.now) {
  const held = new Map<string, Held<T>>();
  return async (key: string, make: () => Promise<T>): Promise<T> => {
    const have = held.get(key);
    if (have?.value !== undefined && (have.reading || now() - have.at < fresh)) return have.value;
    if (have?.reading) return have.reading;
    const entry: Held<T> = have ?? { at: 0 };
    if (!have) {
      if (held.size >= most) held.delete(held.keys().next().value!);
      held.set(key, entry);
    }
    entry.reading = make().then((value) => {
      entry.value = value; entry.at = now(); entry.reading = undefined;
      return value;
    }, (e) => {
      entry.reading = undefined;
      if (entry.value === undefined) held.delete(key);
      throw e;
    });
    if (entry.value === undefined) return entry.reading;
    entry.reading.catch((e) => console.error(e));
    return entry.value;
  };
}

export const packed = (value: unknown): Part => {
  const body = JSON.stringify(value);
  return { body, version: createHash('sha1').update(body).digest('hex').slice(0, 16) };
};
