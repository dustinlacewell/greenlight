/** The production this page shows, as the server wrote it into the page. It stands before anything else is drawn. */
import { useFolders, useOlder } from '../shared/folders.ts';
import { type Folders } from '../../core/formats/folders.ts';

interface Told { name: string; patron: string; readonly: boolean; away: boolean; folders: Partial<Folders>; older: string[]; bets: boolean; refused: string }

function told(): Partial<Told> {
  if (typeof document === 'undefined') return {};
  try { return JSON.parse(document.querySelector<HTMLMetaElement>('meta[name="production"]')?.content || '{}'); } catch { return {}; }
}

const { name = 'A production', patron = 'the patron', readonly = false, away = false, folders = {}, older, bets = false, refused = '' } = told();
useFolders(folders);
useOlder(older);

/** `away`: opened from outside, where films are watched on YouTube. `bets`: the crew bets on what the patron will choose.
 *  `refused`: why the settings can't be used; then there is nothing else to show. */
export const production = { name, patron, readonly, away, bets, refused };
export const SITE = 'Greenlight';
