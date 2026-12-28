/** The production this page shows, as the server wrote it into the page. It stands before anything else is drawn. */
import { useFolders } from '../shared/folders.ts';

interface Told { name: string; patron: string; readonly: boolean; folders: Record<string, unknown> }

function told(): Partial<Told> {
  if (typeof document === 'undefined') return {};
  try { return JSON.parse(document.querySelector<HTMLMetaElement>('meta[name="production"]')?.content || '{}'); } catch { return {}; }
}

const { name = 'A production', patron = 'the patron', readonly = false, folders = {} } = told();
useFolders(folders);

export const production = { name, patron, readonly };
export const SITE = 'Greenlight';
