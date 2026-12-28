import type { ComponentPropsWithRef } from 'react';
import { go } from '../route.ts';

/** A real link, so that it can be opened in a new tab; a plain click stays in the page. */
export function Link({ to, onClick, ...rest }: ComponentPropsWithRef<'a'> & { to: string }) {
  return (
    <a {...rest} href={to} onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      go(to);
    }} />
  );
}
