/** The pictures of one field. Any field for words to us asks for them with the name its words are kept under. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { newId } from '../deck/new-id.ts';
import { dropFrom, givePictures, listen, picturesOf, takePictures } from './lists.ts';
import { FULL, refusalOf, roomFor, takenFrom } from './rules.ts';
import { shrink } from './shrink.ts';
import { dropPictures, putPicture } from './store.ts';

export interface Pictures {
  /** what goes with the words */
  ids: string[];
  any: boolean;
  /** one is being made ready */
  busy: boolean;
  /** why one was not taken */
  wrong: string;
  /** a sentence under the pictures */
  say: (why: string) => void;
  add: (files: File[]) => Promise<void>;
  /** taken off by them, or lost by the browser */
  remove: (id: string, why?: string) => void;
  /** They go with an answer now; nothing, where there are none. */
  take: () => string[] | undefined;
  /** Undo: they stand here again. */
  give: (ids?: string[]) => void;
  /** These went with the words. */
  sent: (ids: string[]) => void;
  /** stands on the part of the page that holds the field and its buttons */
  onPaste: (e: Pasted) => void;
}
/** An event of React or of the window. */
type Pasted = { clipboardData: DataTransfer | null; preventDefault: () => void };

export function usePictures(name: string): Pictures {
  const ids = useSyncExternalStore(listen, () => picturesOf(name));
  const [ready, setReady] = useState(0);
  const [wrong, setWrong] = useState('');
  useEffect(() => setWrong(''), [name]);

  async function add(files: File[]) {
    const good = files.filter((f) => !refusalOf(f));
    const taken = good.slice(0, roomFor(picturesOf(name).length + ready, good.length));
    setWrong(taken.length < good.length ? FULL : files.map(refusalOf).find(Boolean) ?? '');
    setReady((n) => n + taken.length);
    for (const file of taken) {
      try {
        const small = await shrink(file);
        const id = newId();
        await putPicture({ id, type: small.type, bytes: await small.arrayBuffer(), at: Date.now() });
        givePictures(name, [id]);
      } catch (e) { setWrong((e as Error).message); }
      setReady((n) => n - 1);
    }
  }
  return {
    ids, any: ids.length > 0, busy: ready > 0, wrong, add, say: setWrong,
    remove: (id, why = '') => { dropFrom(name, [id]); void dropPictures([id]); setWrong(why); },
    take: () => { setWrong(''); return takePictures(name); },
    give: (back) => givePictures(name, back),
    sent: (gone) => { dropFrom(name, gone); setWrong(''); },
    onPaste(e) {
      const files = [...(e.clipboardData?.files ?? [])];
      if (takenFrom({ text: e.clipboardData?.getData('text/plain') ?? '', files }) === 'words') return;
      e.preventDefault();
      void add(files);
    },
  };
}
