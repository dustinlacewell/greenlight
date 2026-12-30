/** The categories at the side of the window, in their order. One stands here when its page does something. */
import type { ComponentType } from 'react';
import type { IconName } from '../deck/icons.tsx';
import { AccountsPage } from './accounts/AccountsPage.tsx';

export interface Category { id: string; name: string; sign: IconName; Page: ComponentType }
export const CATEGORIES: readonly Category[] = [
  { id: 'accounts', name: 'Accounts', sign: 'person', Page: AccountsPage },
];
export const categoryOf = (id: string): Category => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
