/** The mark pressed at the desk and not sent yet: it stays lit when they leave the page and come back. */
import { useState } from 'react';
import type { Grade } from '../../../../core/formats/verdicts.ts';
import { keep, kept } from '../../deck/kept.ts';

/** `over`: the mark the film wore when this one was pressed. */
interface Kept { grade: Grade; over?: Grade }
const key = (file: string) => `mark:${file}`;

/** The one kept, unless the film has got another mark since. Pure. */
export const stillPicked = (was: Kept | undefined, worn?: Grade): Grade | undefined => (was && was.over === worn ? was.grade : undefined);

/** undefined: nothing pressed; null: the mark it wears was taken off here. `forget`: it has been sent. */
export function usePicked(file: string, worn?: Grade): [Grade | null | undefined, (to?: Grade | null) => void, () => void] {
  const [own, setOwn] = useState<{ file: string; picked: Grade | null | undefined }>();
  const picked = own?.file === file ? own.picked : stillPicked(kept<Kept | undefined>(key(file), undefined), worn);
  const pick = (to?: Grade | null) => {
    keep(key(file), to ? { grade: to, over: worn } : undefined);
    setOwn({ file, picked: to });
  };
  return [picked, pick, () => pick(undefined)];
}
