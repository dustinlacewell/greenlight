/** The talk rests at its newest words and stays there while more come, until they scroll up to read. */
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const NEAR = 60;
export function useFoot(box: RefObject<HTMLDivElement | null>, inner: RefObject<HTMLDivElement | null>) {
  const stays = useRef(true);
  const [away, setAway] = useState(false);
  const toFoot = useCallback(() => {
    stays.current = true;
    setAway(false);
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [box]);
  useLayoutEffect(() => {
    const el = box.current!;
    const keep = () => { if (stays.current) el.scrollTop = el.scrollHeight; };
    const scrolled = () => {
      stays.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR;
      setAway(!stays.current);
    };
    const watch = new ResizeObserver(keep);
    watch.observe(el);
    watch.observe(inner.current!);
    el.addEventListener('scroll', scrolled, { passive: true });
    keep();
    return () => { watch.disconnect(); el.removeEventListener('scroll', scrolled); };
  }, [box, inner]);
  /** What is put in above leaves the words they read where they are. */
  const holding = useCallback(async (job: () => Promise<void>) => {
    const el = box.current!;
    const below = el.scrollHeight - el.scrollTop;
    await job();
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - below; });
  }, [box]);
  return { away, toFoot, holding };
}
