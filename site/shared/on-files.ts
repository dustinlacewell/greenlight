/** What a note says it is on: up to three files, or a folder where there are many (core/formats/marks.ts). Pure. */
import { DIR } from './folders.ts';

/** more than these are named by the folder they lie in */
const NAMED = 3;
/** The folder of all output says nothing of a work: a folder nearer to the top is not a name for its files */
const deep = () => DIR.output.split('/').length + 1;

const folderOf = (path: string) => path.slice(0, path.lastIndexOf('/') + 1);
function common(folders: string[]): string {
  const parts = folders.map((f) => f.split('/').slice(0, -1));
  const same = parts[0].filter((p, i) => parts.every((other) => other.slice(0, i + 1).join('/') === parts[0].slice(0, i + 1).join('/')));
  return same.length ? `${same.join('/')}/` : '';
}

/** Up to three files are named; of more, the folder they share; where that is no name for them, the folders they lie in. */
export function namedFiles(files: string[]): string[] {
  const all = [...new Set(files)];
  if (all.length <= NAMED) return all;
  const folders = [...new Set(all.map(folderOf).filter(Boolean))];
  const one = folders.length ? common(folders) : '';
  if (one.split('/').length - 1 >= deep()) return [one];
  return folders.length && folders.length <= NAMED ? folders : one ? [one] : all.slice(0, NAMED);
}

