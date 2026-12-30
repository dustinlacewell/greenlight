/** The inbox on this disk (docs/formats/inbox.md): written by the director's program only, whole or not at all. */
import { renameSync } from 'node:fs';
import { changePage, readPage, type Format } from '../../../../core/store/page.ts';
import { ownFile } from '../../base/own-file.ts';
import { DIR } from '../../../shared/folders.ts';
import { EMPTY, type Inbox } from './inbox.ts';

export const inboxFile = (root: string): string => ownFile(root, DIR.cache, 'inbox.json');

const isObject = (v: unknown): v is object => !!v && typeof v === 'object' && !Array.isArray(v);
const INBOX: Format<Inbox> = {
  parse(text) {
    if (!text.trim()) return EMPTY;
    const inbox = JSON.parse(text) as Inbox;
    if (!Array.isArray(inbox?.items) || !isObject(inbox.done) || !Array.isArray(inbox.failed)) throw new Error('not an inbox');
    return inbox;
  },
  print: (inbox) => `${JSON.stringify(inbox, null, 1)}\n`,
};

/** Fails where the page is there and cannot be read. */
export const readInbox = (root: string): Inbox => readPage(inboxFile(root), INBOX.parse);

export async function changeInbox(root: string, change: (inbox: Inbox) => Inbox): Promise<Inbox> {
  // Nearly always nothing changes: then nobody is kept waiting at the lock.
  const now = readInbox(root);
  return change(now) === now ? now : changePage(inboxFile(root), INBOX, change);
}

/** Keeps a page that cannot be read under another name, and says which; nothing where the page is good. */
export function setAside(root: string, now: number): string | undefined {
  try { readInbox(root); return undefined; } catch {
    const aside = `${inboxFile(root)}.broken-${now}`;
    renameSync(inboxFile(root), aside);
    return aside;
  }
}
