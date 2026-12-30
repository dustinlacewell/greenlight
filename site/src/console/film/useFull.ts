/** The whole screen for a film and its keys. There the keys go away when nothing moves for a while. An iPhone lets only the film itself be that large. */
import { useCallback, useEffect, useState, type RefObject } from 'react';

const REST = 2400;
type Phone = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

export function useFull(stage: RefObject<HTMLElement | null> | undefined) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(!!stage?.current && document.fullscreenElement === stage.current);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, [stage]);
  useEffect(() => {
    const el = stage?.current;
    if (!full || !el) return;
    let rest = 0;
    const wake = () => { delete el.dataset.idle; clearTimeout(rest); rest = window.setTimeout(() => { el.dataset.idle = ''; }, REST); };
    const signs = ['pointermove', 'pointerdown', 'keydown'] as const;
    signs.forEach((s) => el.addEventListener(s, wake));
    wake();
    return () => { clearTimeout(rest); delete el.dataset.idle; signs.forEach((s) => el.removeEventListener(s, wake)); };
  }, [full, stage]);
  const turn = useCallback(() => {
    const el = stage?.current;
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (el?.requestFullscreen) return void el.requestFullscreen().catch(() => {});
    (el?.querySelector('video') as Phone | null)?.webkitEnterFullscreen?.();
  }, [stage]);
  return { full, turn };
}
