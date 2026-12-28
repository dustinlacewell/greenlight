/** On a card of the phone: what they were shown of the same thing before. The newest plays; the older ones stand under it there. */
import { AnyFile } from './AnyFile.tsx';
import { versionsOf, waitingFiles } from './file-facts.ts';
import { useHere } from './here.tsx';

export function Earlier({ thing }: { thing: string }) {
  const { film, index } = useHere();
  const [newest] = thing === 'film' ? [] : versionsOf(thing, index, waitingFiles(film, thing));
  return newest ? <AnyFile file={newest.path} as="line" says="The last one you saw" /> : null;
}
