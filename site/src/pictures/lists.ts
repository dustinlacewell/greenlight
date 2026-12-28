/** Which pictures lie in which field: their ids, under the name the field's words are kept under. */
import { roomFor } from './rules.ts';

const KEY = 'greenlight.pictures';
const MOST = 60;
const NONE: string[] = [];
type Lists = Record<string, string[]>;

let own: Lists | undefined;
const all = (): Lists => {
  if (!own) try { own = (JSON.parse(localStorage.getItem(KEY) ?? 'null') as Lists | null) ?? {}; } catch { own = {}; }
  return own;
};
const listeners = new Set<() => void>();
function put(name: string, ids: string[]): void {
  const { [name]: _, ...others } = all();
  own = Object.fromEntries([...Object.entries(others), ...(ids.length ? [[name, ids]] : [])].slice(-MOST)) as Lists;
  try { localStorage.setItem(KEY, JSON.stringify(own)); } catch { /* kept in the page */ }
  for (const f of listeners) f();
}
// Another window of the site: its lists are the truth too.
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  own = undefined;
  for (const f of listeners) f();
});

export const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const picturesOf = (name: string): string[] => all()[name] ?? NONE;
/** As many as there is room for; the rest is not taken. */
export function givePictures(name: string, ids: string[] = []): void {
  const held = picturesOf(name);
  const fresh = ids.filter((id) => !held.includes(id));
  if (fresh.length) put(name, [...held, ...fresh.slice(0, roomFor(held.length, fresh.length))]);
}
export const dropFrom = (name: string, ids: string[]): void => put(name, picturesOf(name).filter((id) => !ids.includes(id)));
/** They go with an answer now: the field is empty of them. Nothing, where it had none. */
export function takePictures(name: string): string[] | undefined {
  const ids = picturesOf(name);
  if (!ids.length) return undefined;
  put(name, []);
  return ids;
}
export const listed = (): Set<string> => new Set(Object.values(all()).flat());

/** The field that opens after a tap: its pictures are in the answer as well, and the answer is what counts when the page was closed. */
export const AFTER = 'with:';
export const forgetAnswers = (): void => { for (const name of Object.keys(all())) if (name.startsWith(AFTER)) put(name, []); };
