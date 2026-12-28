/** Films side by side under one play and one scrub. The longest one leads; the others are kept in step. */
import { useEffect, useRef, useState } from 'react';
import type { Playback } from './playback.ts';

export function useSync(heard: string) {
  const films = useRef(new Map<string, Playback>());
  const set = useRef(new Map<string, number>());
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [total, setTotal] = useState(0);
  const all = () => [...films.current.values()];
  const leader = () => all().sort((a, b) => b.duration() - a.duration())[0];
  const seek = (t: number) => {
    for (const v of all()) v.seek(t);
    setTime(t);
  };
  const toggle = () => {
    const lead = leader();
    if (!lead) return;
    if (playing) {
      for (const v of all()) v.pause();
    } else {
      const from = lead.ended() ? 0 : lead.time();
      seek(from);
      for (const v of all()) if (from < (v.duration() || Infinity)) v.play();
    }
    setPlaying(!playing);
  };
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const step = (now: number) => {
      const lead = leader();
      if (!lead || lead.ended()) return setPlaying(false);
      setTime(lead.time());
      for (const [key, v] of films.current) {
        const apart = v !== lead && !v.ended() && Math.abs(v.time() - lead.time()) > Math.max(v.slack, lead.slack);
        // A film that was just set needs a moment to get there.
        if (apart && now - (set.current.get(key) ?? 0) > 1500) { v.seek(lead.time()); set.current.set(key, now); }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => {
    for (const [key, v] of films.current) v.sound(key === heard);
  }, [heard]);
  const measured = () => setTotal(leader()?.duration() ?? 0);
  const hold = (key: string) => (v: Playback | undefined) => {
    if (!v) return void films.current.delete(key);
    films.current.set(key, v);
    v.sound(key === heard);
    if (v.duration()) measured();
  };
  return { hold, measured, toggle, seek, playing, time, total };
}
