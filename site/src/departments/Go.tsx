/** A link inside the departments. It remembers the page it was pressed on, so that the next page can offer the way back. */
import type { ComponentPropsWithRef } from 'react';
import { go } from '../route.ts';

export interface Came { came?: string }
export const cameFrom = (): string | undefined => (history.state as Came | null)?.came;

/** What the page one is on is called: its own title on the page, the innermost. */
const here = () => [...document.querySelectorAll('.col-main [data-title]')].at(-1)?.getAttribute('data-title') ?? undefined;

export function Go({ to, onClick, ...rest }: ComponentPropsWithRef<'a'> & { to: string }) {
  return (
    <a {...rest} href={to} onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      go(to, false, { came: here() });
    }} />
  );
}
