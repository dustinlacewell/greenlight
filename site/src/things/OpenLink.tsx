/**
 * What opens a thing, whatever its face is. A real link to the page with the thing opened over it, so that it can be
 * sent and opened in a tab of its own; a plain click opens it here.
 */
import type { ComponentProps } from 'react';
import { address } from '../route.ts';
import { open, swap } from './open.ts';
import { withThing, type Thing } from './thing.ts';

/** `swaps`: inside an opened thing it takes its place. */
type Props = Omit<ComponentProps<'a'>, 'href' | 'onClick'> & { thing: Thing; swaps?: boolean };

export function OpenLink({ thing, swaps, ...rest }: Props) {
  return (
    <a {...rest} href={withThing(address(), thing)} onClick={(e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      (swaps ? swap : open)(thing);
    }} />
  );
}
