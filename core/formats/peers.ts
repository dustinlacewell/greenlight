/** How a peer over the network is written down, and the line by which two come together (docs/formats/peers.md). Pure, and at home in a browser. */
import { Refused } from '../refused.ts';

const KEY = /^iroh:([0-9a-f]{64})$/;
/** The public key in `peers` of greenlight.json; nothing where a folder stands there. */
export const keyIn = (written: string): string | undefined => KEY.exec(written)?.[1];
export const withKey = (key: string): string => `iroh:${key}`;

const LINE = 'greenlight-peer:';
const VERSION = 1;
const [OF_KEY, OF_PASSWORD] = [32, 16];
/** Both in hexadecimal. */
export interface Invite { key: string; password: string }

export function inviteLine({ key, password }: Invite): string {
  const bytes = [VERSION, ...(`${key}${password}`.match(/../g) ?? []).map((two) => parseInt(two, 16))];
  return LINE + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** The line, wherever in the pasted text it stands. */
export function readInvite(pasted: string): Invite {
  const found = /greenlight-peer:([\w-]*)/.exec(pasted);
  if (!found) throw new Refused(`This is no invite. One begins with ${LINE}`);
  let bytes: number[] = [];
  try { bytes = [...atob(found[1].replaceAll('-', '+').replaceAll('_', '/'))].map((c) => c.charCodeAt(0)); } catch { /* it is not whole */ }
  if (bytes.length && bytes[0] !== VERSION) throw new Refused('This invite was made by another version of Greenlight. Bring both to the same one.');
  if (bytes.length !== 1 + OF_KEY + OF_PASSWORD) throw new Refused('This invite is not whole. Copy it once more.');
  const hex = bytes.slice(1).map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return { key: hex.slice(0, OF_KEY * 2), password: hex.slice(OF_KEY * 2) };
}

export const MOST_NAME = 40;
/** "Zoë's Studio" is written `zoe-s-studio`; empty where nothing of it can be written. */
export const peerNameOf = (typed: string): string => typed.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').slice(0, MOST_NAME).replace(/^-+|-+$/g, '');
/** `next-door` as a page shows it. */
export const calledOf = (name: string): string => (name ? name[0].toUpperCase() + name.slice(1).replaceAll('-', ' ') : '');
