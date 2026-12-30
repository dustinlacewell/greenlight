/** A picture that is pressed as a whole: one small key stands on it and goes down with the finger, wherever on the picture that is. */
import { useRef, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { Cap, type Face } from './Cap.tsx';
import { useTravel } from './switch/useTravel.ts';

type Props = Face & Omit<ComponentProps<'button'>, 'children'> & { over: ReactNode };
export function FaceKey({ over, sign, signSize, lamp, busy, children, className = '', style, ...rest }: Props) {
  const own = useRef<HTMLButtonElement>(null);
  const { hand, depth } = useTravel(own, false);
  return (
    <button type="button" {...rest} {...hand} ref={own} className={className} style={{ ...style, '--d': depth } as CSSProperties}>
      {over}
      <span className="key is-worn"><Cap sign={sign} signSize={signSize} lamp={lamp} busy={busy}>{children}</Cap></span>
    </button>
  );
}
