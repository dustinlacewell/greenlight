import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';

/** The full path of a file inside the film's folder, or nothing. Links are followed before the check. */
export function inside(root: string, rel: string): string | undefined {
  if (!rel || rel.includes('\0') || /^[/\\]/.test(rel) || rel.includes(':')) return;
  try {
    const home = realpathSync(root);
    const full = realpathSync(join(home, rel));
    const back = relative(home, full);
    if (!back || back === '..' || back.startsWith(`..${sep}`) || isAbsolute(back) || !statSync(full).isFile()) return;
    return full;
  } catch {
    return;
  }
}
