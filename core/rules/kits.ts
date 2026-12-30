/** What of a kit is laid down, and what stays (docs/formats/kits.md). Pure. */
import { glob } from '../formats/patterns.ts';

const CACHES = ['__pycache__', 'node_modules', 'thumbs.db', 'desktop.ini', '*.pyc', '*.half', '*.lock'].map(glob);

/** Caches and hidden files never go along, nor what the kit names under `not`: a path, a folder, or a sign like *.png */
export function staysBehind(path: string, leave: readonly string[] = []): boolean {
  const names = path.split('/');
  if (names.some((n) => n.startsWith('.') || CACHES.some((c) => c.test(n.toLowerCase())))) return true;
  return leave.some((p) => glob(p).test(path) || path.startsWith(`${p.replace(/\/+$/, '')}/`) || (!p.includes('/') && names.some((n) => glob(p).test(n))));
}

/** `kept`: the production changed it, and the kit has nothing newer. `left`: it has, and it must not be written over. */
export type Step = 'new' | 'same' | 'changed' | 'kept' | 'left';
/** What happens to one file. Marks: of the kit's file, of the one that lies there, of the one we once laid down. */
export function step(fresh: string, here: string | undefined, laid: string | undefined): Step {
  if (here === undefined) return 'new';
  if (here === fresh) return 'same';
  if (here === laid) return 'changed';
  return laid === fresh ? 'kept' : 'left';
}
