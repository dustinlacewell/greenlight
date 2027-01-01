/** What is ours alone: our secret key, the name we gave last, and the open invitations, in the home folder of the user (docs/formats/peers.md). Only the program that talks with the peers writes here. */
import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isGroup, jsonText } from '../../../core/formats/json.ts';
import { Refused } from '../../../core/refused.ts';
import { read } from '../../../core/store/files.ts';
import { writeWhole } from '../../../core/store/whole.ts';

/** `hash`: of its password, which is nowhere. `as`: how its guest shall see us. `key`: the guest it was used by, who may ask once more if our answer was lost. */
export interface Invitation { id: string; hash: string; until: number; as: string; key?: string }
interface Kept { name: string; invitations: Invitation[] }

const SECRET = 32;
export const DAY = 86_400_000;
const MOST_OPEN = 20;
const hashOf = (password: string): string => createHash('sha256').update(password).digest('hex');
const isInvitation = (v: unknown): v is Invitation => isGroup(v) && [v.id, v.hash, v.as].every((x) => typeof x === 'string') && /^[0-9a-f]{64}$/.test(v.hash as string)
  && typeof v.until === 'number' && (v.key === undefined || typeof v.key === 'string');

export function ownIn(folder: string, { now, random }: { now(): Date; random(size: number): Uint8Array }) {
  const [keyFile, page] = [join(folder, 'key'), join(folder, 'own.json')];
  const house = (): void => { mkdirSync(folder, { recursive: true, mode: 0o700 }); };
  const hex = (size: number): string => Buffer.from(random(size)).toString('hex');
  function kept(): Kept {
    let all: unknown;
    try { all = JSON.parse(read(page) || '{}'); } catch { /* broken: the invitations are lost, and only they */ }
    const { name, invitations } = isGroup(all) ? all : {};
    return { name: typeof name === 'string' ? name : '', invitations: Array.isArray(invitations) ? invitations.filter(isInvitation).filter((one) => one.until > now().getTime()) : [] };
  }
  const keep = (change: Partial<Kept>): void => { house(); writeWhole(page, jsonText({ ...kept(), ...change })); };

  return {
    /** Made once. Whoever has it is this production for all its peers. */
    secret(): Uint8Array {
      house();
      try { writeFileSync(keyFile, hex(SECRET), { flag: 'wx', mode: 0o600 }); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
      const text = readFileSync(keyFile, 'utf8').trim();
      if (!/^[0-9a-f]{64}$/.test(text)) throw new Refused(`The key of this production cannot be read. Without it no peer knows it any more: take ${keyFile} away and invite them anew.`);
      return new Uint8Array(Buffer.from(text, 'hex'));
    },
    name: (): string => kept().name,
    callUs: (name: string): void => { if (name !== kept().name) keep({ name }); },
    open: (): Invitation[] => kept().invitations,
    /** The password is told once, here. */
    invite(as: string): { password: string; invitation: Invitation } {
      const before = kept().invitations;
      if (before.length >= MOST_OPEN) throw new Refused('Too many invites are open. Withdraw one first.');
      const password = hex(16);
      const invitation = { id: hex(6), hash: hashOf(password), until: now().getTime() + DAY, as };
      keep({ invitations: [...before, invitation] });
      return { password, invitation };
    },
    /** The open invitation with this password, if this key may use it. */
    welcomes(password: unknown, key: string): Invitation | undefined {
      const given = Buffer.from(hashOf(typeof password === 'string' ? password : ''), 'hex');
      // Each is compared, whichever fits: how long it takes tells nothing.
      const fits = kept().invitations.filter((one) => timingSafeEqual(Buffer.from(one.hash, 'hex'), given));
      return fits.find((one) => !one.key || one.key === key);
    },
    usedBy: (id: string, key: string): void => keep({ invitations: kept().invitations.map((one) => (one.id === id ? { ...one, key } : one)) }),
    /** Withdrawn, or its guest has shown that our answer arrived. */
    over(which: (one: Invitation) => boolean): void {
      const all = kept().invitations;
      if (all.some(which)) keep({ invitations: all.filter((one) => !which(one)) });
    },
  };
}
export type Own = ReturnType<typeof ownIn>;
