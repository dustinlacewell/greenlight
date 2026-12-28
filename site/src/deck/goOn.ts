/** Which word of theirs is open to be gone on with. One tap opens it, with the cursor at its end. */
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { Again } from '../../shared/types.ts';

let open: Again | undefined;
const listeners = new Set<() => void>();
const set = (next?: Again) => { open = next; for (const f of listeners) f(); };
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => { listeners.delete(f); };
};
export const useOpenWord = () => useSyncExternalStore(subscribe, () => open);
export const closeWord = () => set();
/** All inside the tap: a phone raises its keyboard only then. */
export function goOn(word: Again): void {
  flushSync(() => set(word));
  const field = document.querySelector<HTMLTextAreaElement>('.goon textarea');
  field?.focus();
  field?.setSelectionRange(field.value.length, field.value.length);
}
