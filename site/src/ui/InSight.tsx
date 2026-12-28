/** Something that is told when it comes into sight, a little before it does. */
import { useEffect, useRef, type ReactNode } from 'react';

export function InSight({ onSight, className, children }: { onSight: () => void; className?: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const tell = useRef(onSight);
  tell.current = onSight;
  useEffect(() => {
    const sight = new IntersectionObserver((all) => { if (all.some((a) => a.isIntersecting)) tell.current(); }, { rootMargin: '600px' });
    sight.observe(ref.current!);
    return () => sight.disconnect();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}
