/**
 * The one raised key: press it and it does what its place is for. There is one on a page at most (Send); all else that is
 * pressed lies flat (Act). Its measures, states and light: console.css, made/.
 */
import { useRef, type ComponentProps, type CSSProperties } from 'react';
import { Cap, type Face } from './Cap.tsx';
import { useTravel } from './switch/useTravel.ts';

/** `title`: what it has to say about itself, in the one tip of the site (tip/tips.ts). */
type Props = Face & Omit<ComponentProps<'button'>, 'children'>;
export function Key({ sign, signSize, busy, children, className = '', style, disabled, ref, title, ...rest }: Props) {
  const own = useRef<HTMLButtonElement>(null);
  const { hand, depth } = useTravel(own, false, disabled);
  const { onPointerDown, ...others } = rest;
  return (
    <button type="button" aria-busy={busy || undefined} data-tip={title} {...others} {...hand} disabled={disabled} className={`key ${className}`}
      ref={(el) => { own.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el; }}
      style={{ ...style, '--d': depth } as CSSProperties}
      onPointerDown={(e) => { onPointerDown?.(e); (hand as { onPointerDown?: (e: React.PointerEvent) => void }).onPointerDown?.(e); }}>
      <Cap sign={sign} signSize={signSize} busy={busy}>{children}</Cap>
    </button>
  );
}
