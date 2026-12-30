/**
 * A key: press it and it does something. `on` makes it one that stays down: true is down and lit. `kind`: "main" is moulded
 * in bone, one on a page; "danger" has red lettering. Its measures, states and light: console.css, made/.
 */
import { useRef, type ComponentProps, type CSSProperties } from 'react';
import { Link } from '../ui/Link.tsx';
import { Cap, type Face } from './Cap.tsx';
import { useTravel } from './switch/useTravel.ts';

export type Kind = 'plain' | 'main' | 'danger';
interface Look extends Face { kind?: Kind; on?: boolean; /** without a lamp although it stays down */ dark?: boolean }
const lampOf = (on: boolean | undefined, dark?: boolean): Face['lamp'] => (on === undefined || dark ? undefined : 'when-down');
const classOf = (kind: Kind, on: boolean | undefined, more?: string) => `key is-${kind}${on ? ' is-on' : ''}${more ? ` ${more}` : ''}`;

/** What a key has to say about itself stands in the one tip of the site (tip/tips.ts). */
const toldBy = (title?: string) => (title ? { 'data-tip': title } : {});

type Props = Look & Omit<ComponentProps<'button'>, 'children'>;
export function Key({ kind = 'plain', on, dark, sign, signSize, lamp, busy, children, className, style, disabled, ref, title, ...rest }: Props) {
  const own = useRef<HTMLButtonElement>(null);
  const { hand, depth } = useTravel(own, !!on, disabled);
  const { onPointerDown, ...others } = rest;
  return (
    <button type="button" aria-pressed={on} aria-busy={busy || undefined} {...toldBy(title)} {...others} {...hand} disabled={disabled} className={classOf(kind, on, className)}
      ref={(el) => { own.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el; }}
      style={{ ...style, '--d': depth } as CSSProperties}
      onPointerDown={(e) => { onPointerDown?.(e); (hand as { onPointerDown?: (e: React.PointerEvent) => void }).onPointerDown?.(e); }}>
      <Cap sign={sign} signSize={signSize} lamp={lamp ?? lampOf(on, dark)} busy={busy}>{children}</Cap>
    </button>
  );
}

/** A key that leads somewhere: a real link. */
type LinkProps = Look & Omit<ComponentProps<typeof Link>, 'children'>;
export function KeyLink({ kind = 'plain', on, dark, sign, signSize, lamp, busy, children, className, style, title, ...rest }: LinkProps) {
  const own = useRef<HTMLAnchorElement>(null);
  const { hand, depth } = useTravel(own, !!on);
  return (
    <Link {...toldBy(title)} {...rest} {...hand} ref={own} draggable={false} className={classOf(kind, on, className)} style={{ ...style, '--d': depth } as CSSProperties}>
      <Cap sign={sign} signSize={signSize} lamp={lamp ?? lampOf(on, dark)} busy={busy}>{children}</Cap>
    </Link>
  );
}
