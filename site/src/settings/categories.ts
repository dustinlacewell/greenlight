/** The categories at the side of the window, in their order. One stands here when its page does something. */
import type { ComponentType } from 'react';
import { AccountsPage } from './accounts/AccountsPage.tsx';
import type { Shape } from './IconAct.tsx';

export interface Category { id: string; name: string; sign: Shape; Page: ComponentType }
export const CATEGORIES: readonly Category[] = [
  { id: 'accounts', name: 'Accounts', sign: 'user', Page: AccountsPage },
];
export const categoryOf = (id: string): Category => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
