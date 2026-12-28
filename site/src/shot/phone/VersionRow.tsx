/** The versions, swiped sideways, each with their verdict on it. A ring: shown, and not judged yet; gold where it waits in Judge. */
import { useEffect, useRef } from 'react';
import type { Grade, Media } from '../../../shared/types.ts';
import { thumbUrl } from '../../api.ts';
import { HeartSign } from '../../heart/Heart.tsx';

interface Props {
  theirs: Media[]; rest: Media[]; waits: (m: Media) => boolean; chosen: string; grade: (m: Media) => Grade | undefined; onChoose: (path: string) => void
  /** the makers' other tries, in a sheet */
  onMore: () => void
}

export function VersionRow({ theirs, rest, waits, chosen, grade, onChoose, onMore }: Props) {
  const row = useRef<HTMLDivElement>(null);
  // The one on screen is brought into sight, in the row alone.
  useEffect(() => {
    const at = row.current?.querySelector<HTMLElement>('[aria-current]');
    if (at) row.current!.scrollLeft = at.offsetLeft - (row.current!.clientWidth - at.offsetWidth) / 2;
  }, [chosen]);
  // One of the others that is on the screen stands at the end of the row, so that the row says where they are.
  const list = [...theirs, ...rest.filter((m) => m.path === chosen)];
  if (list.length < 2 && rest.length === 0) return null;
  return (
    <div className="version-row" data-sideways ref={row} role="list" aria-label="Versions">
      {list.map((m, i) => {
        const g = grade(m);
        return (
          <button key={m.path} aria-current={m.path === chosen || undefined} onClick={() => onChoose(m.path)}
            aria-label={`Version ${i + 1} of ${list.length}${g ? `, ${g}` : ''}`}>
            {m.kind === 'audio' ? <span>Sound</span> : <img src={thumbUrl(m.path, m.mtime)} alt="" loading="lazy" decoding="async" />}
            <HeartSign file={m.path} />
            {g ? <b className={`v-${g}`}>{g[0].toUpperCase() + g.slice(1)}</b> : m.shownAt ? <i className={waits(m) ? 'waits' : undefined} aria-label="not judged" /> : null}
          </button>
        );
      })}
      {rest.length > 0 && <button className="all" onClick={onMore}>{rest.length} more</button>}
    </div>
  );
}
