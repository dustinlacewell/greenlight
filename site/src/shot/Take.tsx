/** One version on the contact sheet: its picture, its name, and what has been said of it. */
import type { Media } from '../../shared/types.ts';
import { HeartOn } from '../heart/Heart.tsx';
import { base, when } from '../ui/format.ts';
import { Thumb } from '../ui/Thumb.tsx';

export interface Sheet {
  chosen?: string;
  pick?: string;
  since: number;
  /** the versions marked for comparing; undefined when not comparing */
  picking?: string[];
  onTake: (path: string) => void;
}

export function Take({ media: m, chosen, pick, since, picking, onTake }: Sheet & { media: Media }) {
  const on = `${m.path === chosen ? ' chosen' : ''}${picking?.includes(m.path) ? ' picked' : ''}${m.mtime > since ? ' fresh' : ''}`;
  return (
    <HeartOn className="on-tile" file={m.path}>
    <button title={base(m.path)} className={`version${on}`} disabled={!!picking && m.kind === 'audio'} onClick={() => onTake(m.path)}>
      <Thumb media={m} />
      <span className="tags">
        {m.path === pick && <b>pick</b>}
        {m.shownAt && <b className="shown">shown</b>}
        {m.grade && <b className={`v-${m.grade}`}>{m.grade}</b>}
        <span>{when(m.shownAt ?? m.mtime)}</span>
      </span>
    </button>
    </HeartOn>
  );
}
