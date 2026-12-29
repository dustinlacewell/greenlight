/** What a row of the bell says. Pure. */
import type { Notice } from '../../shared/notices.ts';
import { nameOfWho } from '../threads/names.ts';

/** "The director", "Harbour light and The director", "Harbour light and 3 others" */
export function names(who: string[]): string {
  const [one, two, ...more] = who.map(nameOfWho);
  if (!two) return one ?? '';
  return more.length ? `${one} and ${more.length + 1} others` : `${one} and ${two.replace(/^The /, 'the ')}`;
}

export function deed({ ring, own, count }: Pick<Notice, 'ring' | 'own' | 'count'>): string {
  if (ring === 'name') return 'mentioned you on';
  if (ring === 'comment') return count > 1 ? `left ${count} comments on` : 'commented on';
  if (ring === 'message') return count > 1 ? `sent you ${count} messages` : 'sent you a message';
  if (ring === 'asks') return 'asks you for a yes or a no';
  if (ring === 'waits') return count > 1 ? `${count} new things wait for you:` : 'A new one waits for you:';
  const what = own ? 'note' : 'comment';
  return count > 1 ? `answered you ${count} times on` : `replied to your ${what} on`;
}
