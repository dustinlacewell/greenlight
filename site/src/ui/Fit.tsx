/** A name printed whole or not at all: too wide for its place, it drops to a second line that is not seen (.fit, shell.css). */
import { useLayoutEffect, useRef } from 'react';

export const Fit = ({ children }: { children: string }) => <span className="fit"><span>{children}</span></span>;

/** The same over two lines. A stylesheet can't tell that a third line would be cut off, so it is measured. */
export function FitTwo({ children }: { children: string }) {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => el.classList.toggle('out', el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
    const eye = new ResizeObserver(measure);
    eye.observe(el);
    measure();
    return () => eye.disconnect();
  }, [children]);
  return <span className="fit two" ref={box}><span>{children}</span></span>;
}
