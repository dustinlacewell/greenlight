/**
 * What is typed and not yet sent stays on the phone: a page left, turned, renewed or opened anew finds it again.
 * And a send takes away only what it sent: words typed or dictated while it went stay in the field.
 */
import { useRef, useState } from 'react';

const KEY = 'greenlight.typed';
const MOST = 40;
let spare: Record<string, unknown> = {};
const all = (): Record<string, unknown> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? spare; } catch { return spare; }
};
export function keep(name: string, value: unknown) {
  const { [name]: _, ...others } = all();
  spare = Object.fromEntries([...Object.entries(others), ...(value === '' || value === undefined ? [] : [[name, value]])].slice(-MOST));
  try { localStorage.setItem(KEY, JSON.stringify(spare)); } catch { /* kept in the page */ }
}
export const kept = <T,>(name: string, empty: T): T => (all()[name] as T | undefined) ?? empty;

/** What stays in the field when `sent` has gone. Pure. */
export const unsent = (now: string, sent: string): string =>
  now === sent ? '' : now.startsWith(sent) ? now.slice(sent.length).trimStart() : now;

export function useKept(name: string): [string, (words: string) => void, (sent: string) => void] {
  const [own, setOwn] = useState(() => ({ name, words: kept(name, '') }));
  const words = own.name === name ? own.words : kept(name, '');
  const now = useRef(words);
  now.current = words;
  const set = (next: string) => {
    now.current = next;
    keep(name, next);
    setOwn({ name, words: next });
  };
  return [words, set, (sent) => set(unsent(now.current, sent))];
}

/**
 * The words of a field once the keyboard and dictation have handed over all of them: the field lets go first, and is
 * read a moment later.
 */
export function settled(field: HTMLTextAreaElement | HTMLInputElement | null): Promise<string> {
  field?.blur();
  return new Promise((done) => setTimeout(() => done(field?.value ?? ''), 80));
}
