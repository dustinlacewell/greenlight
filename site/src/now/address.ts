/** Where an effort and its tabs stand: /now/first-boat/media, and one talk of it at /now/first-boat/talk?read=<page>. Pure. */
export const TABS = [
  { id: 'all', name: 'All' }, { id: 'media', name: 'Media' }, { id: 'talk', name: 'Talk' }, { id: 'words', name: 'Your words' },
] as const;
export type Tab = (typeof TABS)[number]['id'];

export const tabOf = (named?: string): Tab => TABS.find((t) => t.id === named)?.id ?? 'all';

export const effortAt = (id: string, tab: Tab = 'all', read?: string): string =>
  `/now/${encodeURIComponent(id)}${tab === 'all' ? '' : `/${tab}`}${read ? `?read=${encodeURIComponent(read).replaceAll('%2F', '/')}` : ''}`;
