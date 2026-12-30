/** A picture, a film or a sound by its path, as it stands on the disk now. */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import type { Shot } from '../../shared/effort.ts';
import { kindOf } from '../../../core/formats/kinds.ts';

export function shotAt(root: string, path: string): Shot | undefined {
  const kind = kindOf(path);
  if (!kind || path.includes('..')) return;
  try { return { path, kind, mtime: Math.round(statSync(join(root, path)).mtimeMs) }; } catch { return; }
}
