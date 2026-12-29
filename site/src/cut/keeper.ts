/** Saves the film behind the page, one change at a time (keeping.ts). It goes on when the owner has left for another page. */
import type { Cut, SavedCut } from '../../shared/cut.ts';
import { post } from '../api.ts';
import * as K from './keeping.ts';

const AGAIN_MS = 8000;
let keeping: K.Keeping | undefined;
let timer = 0;
let version = 0;
const listeners = new Set<() => void>();
export const onKept = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

function set(next: K.Keeping): void {
  if (next === keeping) return;
  keeping = next;
  version++;
  send();
  for (const f of listeners) f();
}
function send(): void {
  const cut = K.toSend(keeping!);
  if (!cut) return;
  clearTimeout(timer);
  keeping = K.sent(keeping!);
  post<{ stamp: string }>('cut', cut).then(({ stamp }) => set(K.saved(keeping!, stamp)), (e: Error) => {
    const away = e instanceof TypeError;
    set(K.refused(keeping!, away ? 'Your last change is not saved yet: the site does not answer. It is still here, and is sent again by itself.' : e.message));
    if (away) timer = window.setTimeout(() => set(K.retry(keeping!)), AGAIN_MS);
  });
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => { if (keeping && K.unsaved(keeping)) e.preventDefault(); });
}

const NONE: Cut = { scenes: [], stands: {} };
export const keeper = {
  /** Nothing before the page is opened. */
  get now(): Cut { return keeping?.history.now ?? NONE; },
  get version() { return version; },
  get canUndo() { return !!keeping?.history.past.length; },
  get canRedo() { return !!keeping?.history.next.length; },
  get said() { return keeping?.said ?? ''; },
  get stuck() { return !!keeping?.stuck; },
  arrive: (cut: SavedCut) => set(keeping ? K.arrived(keeping, cut) : K.opened(cut)),
  change: (next: Cut) => set(K.change(keeping!, next)),
  amend: (next: Cut) => set(K.amend(keeping!, next)),
  undo: () => set(K.back(keeping!)),
  redo: () => set(K.again(keeping!)),
  hush: () => set({ ...keeping!, said: undefined }),
};
