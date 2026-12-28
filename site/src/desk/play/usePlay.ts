/**
 * The clock of the play. It stands still while the picture that is due has not come, so that words never stand on the
 * wrong one. A file that can't be shown is taken out, and the time is shared anew among the others.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PlayDraft } from '../../../server/read/play.ts';
import { beatsOf, cueAt } from './timing.ts';

interface Spot { path: string; into: number }

export function usePlay(all: PlayDraft[], starts: boolean) {
  const [lost, setLost] = useState<ReadonlySet<string>>(new Set());
  const beats = useMemo(() => beatsOf(all.filter((d) => !lost.has(d.path))), [all, lost]);
  const [spot, setSpot] = useState<Spot>({ path: all[0]?.path ?? '', into: 0 });
  const [playing, setPlaying] = useState(starts);
  const [ready, setReady] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState<string>();
  // Where the standing draft is gone, the one that came after it takes its place.
  const at = useMemo(() => {
    const here = beats.findIndex((b) => b.draft.path === spot.path);
    if (here >= 0) return here;
    const was = all.findIndex((d) => d.path === spot.path);
    const next = beats.findIndex((b) => all.indexOf(b.draft) > was);
    return next >= 0 ? next : Math.max(0, beats.length - 1);
  }, [beats, spot.path, all]);
  const beat = beats[at];
  const come = !!beat && ready.has(beat.draft.path);
  // What stood before stays until the next one has come: there is never a black gap.
  if (come && shown !== beat.draft.path) setShown(beat.draft.path);
  const total = beats.at(-1)?.to ?? 0;
  const second = beat ? Math.min(beat.from + (beat.draft.path === spot.path ? spot.into : 0), total) : 0;
  const ended = !!beat && at === beats.length - 1 && second >= total;

  useEffect(() => {
    if (!playing || !beat || !come) return;
    let last = performance.now();
    let now = second;
    let frame = 0;
    const on = (time: number) => {
      // A window that was away does not jump.
      const passed = Math.min(0.1, (time - last) / 1000);
      last = time;
      const before = now;
      now += passed;
      if (now >= beat.to) {
        const next = beats[at + 1];
        setSpot(next ? { path: next.draft.path, into: 0 } : { path: beat.draft.path, into: beat.to - beat.from });
        if (!next) setPlaying(false);
        return;
      }
      if (cueAt(beat, now) !== cueAt(beat, before) || Math.floor(now) !== Math.floor(before)) {
        setSpot({ path: beat.draft.path, into: now - beat.from });
      }
      frame = requestAnimationFrame(on);
    };
    frame = requestAnimationFrame(on);
    return () => cancelAnimationFrame(frame);
  }, [playing, beat, beats, at, second, come]);

  const show = useCallback((i: number) => {
    const to = beats[Math.max(0, Math.min(beats.length - 1, i))];
    if (to) setSpot({ path: to.draft.path, into: 0 });
  }, [beats]);
  const again = useCallback(() => { show(0); setPlaying(true); }, [show]);
  const toggle = useCallback(() => (ended ? again() : setPlaying((p) => !p)), [ended, again]);
  const onReady = useCallback((path: string, is: boolean) => setReady((had) => {
    if (had.has(path) === is) return had;
    return new Set(is ? [...had, path] : [...had].filter((p) => p !== path));
  }), []);
  const onLost = useCallback((path: string) => setLost((had) => (had.has(path) ? had : new Set([...had, path]))), []);
  return { beats, at, beat, shown, cue: come ? cueAt(beat, second) : undefined, second, total, playing, ended, show, again, toggle, onReady, onLost };
}
