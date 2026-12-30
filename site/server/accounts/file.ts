/** The accounts on this disk, beside the talk's own files and outside every repository: the list, which the site writes, and the one in use, which the director's program writes. */
import { readFileSync } from 'node:fs';
import { MOST_NAME, STANDARD } from '../../shared/accounts.ts';
import { isGroup } from '../../../core/formats/json.ts';
import { OUTSIDE, outsideOf, type Outside } from '../../../core/formats/outside.ts';
import { ownFile } from '../base/own-file.ts';
import { DIR } from '../../shared/folders.ts';
import { writeWhole } from '../../../core/store/whole.ts';

/** Without a folder it is the standard login, or a director from outside. */
export interface Listed { id: string; name: string; folder?: string; outside?: { journal?: string } }
/** The folder stands here too, and all of one from outside: the director's program needs no list to go on, nor does the command. */
export interface InUse { id: string; folder?: string; outside?: Outside }
export const inUseOf = ({ id, name, folder, outside }: Listed): InUse => ({ id, ...(folder ? { folder } : {}), ...(outside ? { outside: { name, ...outside } } : {}) });

const isListed = (v: unknown): v is Listed => {
  const { id, name, folder, outside } = (v ?? {}) as Record<string, unknown>;
  return typeof id === 'string' && typeof name === 'string' && !!name && name.length <= MOST_NAME
    && (id === STANDARD ? folder === undefined && !outside : outside ? folder === undefined && isGroup(outside) : typeof folder === 'string' && !!folder);
};
const json = (path: string): unknown => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return undefined; } };

export function readList(root: string): Listed[] {
  const kept = json(ownFile(root, DIR.cache, 'accounts.json')) as { accounts?: unknown } | undefined;
  const all = Array.isArray(kept?.accounts) ? kept.accounts.filter(isListed) : [];
  return [all.find((a) => a.id === STANDARD) ?? { id: STANDARD, name: 'Standard' }, ...all.filter((a) => a.id !== STANDARD)];
}
export const writeList = (root: string, accounts: Listed[]): void => writeWhole(ownFile(root, DIR.cache, 'accounts.json'), `${JSON.stringify({ accounts }, null, 1)}\n`);

export function readInUse(root: string): InUse {
  const { id, folder, outside } = (json(ownFile(root, DIR.cache, OUTSIDE.account)) ?? {}) as Partial<InUse>;
  const far = outsideOf(outside);
  if (typeof id === 'string' && far) return { id, outside: far };
  return typeof id === 'string' && id !== STANDARD && typeof folder === 'string' && folder ? { id, folder } : { id: STANDARD };
}
export const writeInUse = (root: string, one: InUse): void => writeWhole(ownFile(root, DIR.cache, OUTSIDE.account), `${JSON.stringify(one)}\n`);
