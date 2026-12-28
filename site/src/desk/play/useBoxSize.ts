/** How large a box is, told again when it changes. */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

export function useBoxSize<T extends HTMLElement>(): [RefObject<T | null>, { w: number; h: number }] {
  const box = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setSize((was) => (was.w === el.clientWidth && was.h === el.clientHeight ? was : { w: el.clientWidth, h: el.clientHeight }));
    const eye = new ResizeObserver(measure);
    eye.observe(el);
    measure();
    return () => eye.disconnect();
  }, []);
  return [box, size];
}
