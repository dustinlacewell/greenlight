/** The categories at the side of the window, in their order. One stands here when its page does something. */
import type { ComponentType } from 'react';
import type { IconName } from '../deck/icons.tsx';
import { AccountsPage } from './accounts/AccountsPage.tsx';
import { SummariesPage } from './summaries/SummariesPage.tsx';

export interface Category { id: string; name: string; sign: IconName; Page: ComponentType }
export const CATEGORIES: readonly Category[] = [
  { id: 'accounts', name: 'Accounts', sign: 'person', Page: AccountsPage },
  { id: 'summaries', name: 'Summaries', sign: 'words', Page: SummariesPage },
];
export const categoryOf = (id: string): Category => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
