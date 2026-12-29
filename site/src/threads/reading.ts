/** A comment that rang is read when it has stood before their eyes for a moment, or when they came to it by the bell. */
import { useEffect, useRef, useState } from 'react';
import type { Said } from '../../shared/threads.ts';
import { useNotices } from '../bell/useNotices.ts';

const A_MOMENT = 1200;

export function useReading(said: Said, landed?: boolean) {
  const { unread, read } = useNotices();
  const rings = unread.has(said.id);
  /** the mark of what was new stays while they look at it */
  const [fresh, setFresh] = useState(rings);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (rings) setFresh(true); }, [rings]);
  useEffect(() => {
    if (!rings || !ref.current) return;
    const done = () => read([{ key: said.id, ts: said.ts }]);
    if (landed) return done();
    let wait: ReturnType<typeof setTimeout> | undefined;
    const sight = new IntersectionObserver(([at]) => {
      clearTimeout(wait);
      if (at.isIntersecting) wait = setTimeout(() => { if (document.visibilityState === 'visible') done(); }, A_MOMENT);
    }, { threshold: 0.6 });
    sight.observe(ref.current);
    return () => { clearTimeout(wait); sight.disconnect(); };
  }, [rings, landed, said.id]);
  return { fresh, ref };
}
