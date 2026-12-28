import { useEffect, useMemo, useState } from 'react';
import type { Media } from '../../shared/types.ts';
import { go } from '../route.ts';
import { BinRow } from './BinRow.tsx';
import { Take, type Sheet } from './Take.tsx';
import { file, inOrder, jobOf } from './takes.ts';
import { useArrows } from './useArrows.ts';

interface Props { shot: string; media: Media[]; chosen?: string; pick?: string; since: number; onChoose: (path: string) => void }

/** The player is above: after a choice from far down the sheet, it must be in sight. */
const showPlayer = () => requestAnimationFrame(() => document.querySelector('.shot-page .stage')?.scrollIntoView({ block: 'nearest' }));

/** All versions of a shot: those the patron has had before them, then one closed bin for each job, newest first. */
export function Versions({ shot, media, chosen, pick, since, onChoose }: Props) {
  const filed = useMemo(() => file(media, shot, pick), [media, shot, pick]);
  const walk = useMemo(() => inOrder(filed), [filed]);
  const [picking, setPicking] = useState<string[]>();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const show = (job: string, on: boolean) => setOpen((old) => {
    const next = new Set(old);
    if (on) next.add(job); else next.delete(job);
    return next;
  });
  // The bin that holds the version on screen is open when it is not among "shown to you".
  useEffect(() => {
    if (chosen && !filed.yours.some((m) => m.path === chosen)) show(jobOf(chosen, shot), true);
  }, [chosen]);
  useArrows(walk, chosen, onChoose);
  const take = (path: string) => {
    if (picking) return setPicking(picking.includes(path) ? picking.filter((p) => p !== path) : [...picking, path].slice(-4));
    onChoose(path);
    showPlayer();
  };
  const sheet: Sheet = { chosen, pick, since, picking, onTake: take };
  return (
    <section className={`versions${picking ? ' picking' : ''}`}>
      <header>
        <h3>All versions</h3>
        {picking ? (
          <div className="pair">
            <span>{picking.length < 2 ? 'Choose two to four' : `${picking.length} chosen`}</span>
            <button onClick={() => setPicking(undefined)}>Cancel</button>
            <button className="primary" disabled={picking.length < 2}
              onClick={() => go(`/shot/${encodeURIComponent(shot)}/compare?${new URLSearchParams(picking.map((p) => ['v', p]))}`)}>Side by side</button>
          </div>
        ) : media.filter((m) => m.kind !== 'audio').length > 1 && <button onClick={() => setPicking([])}>Compare</button>}
      </header>
      <h4>Shown to you</h4>
      {filed.yours.length > 0
        ? <div className="sheet">{filed.yours.map((m) => <Take key={m.path} media={m} {...sheet} />)}</div>
        : <p className="nothing-yet">Nothing of this shot yet.</p>}
      <h4>Everything the makers made</h4>
      <ul className="bins">
        {filed.bins.map((bin) => (
          <BinRow key={bin.job} bin={bin} open={open.has(bin.job)} onOpen={() => show(bin.job, !open.has(bin.job))} {...sheet} />
        ))}
      </ul>
    </section>
  );
}
