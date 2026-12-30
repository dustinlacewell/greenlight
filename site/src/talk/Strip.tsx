/**
 * What comes and goes over the foot of the talk: trouble, a question of the director, and what goes with the next message.
 * It lies over the talk, which gets as much room below its newest words, so that no control beneath is ever moved by it.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function Strip({ children, onPlace }: { children: ReactNode; /** where the writing box puts what goes with the words */ onPlace: (el: Element | null) => void }) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = own.current!;
    const tell = () => el.closest<HTMLElement>('main')!.style.setProperty('--strip', `${el.offsetHeight}px`);
    const watch = new ResizeObserver(tell);
    watch.observe(el);
    tell();
    return () => watch.disconnect();
  }, []);
  return <div className="dt-strip" ref={own}>{children}<div className="dt-goes-with" ref={onPlace} /></div>;
}
