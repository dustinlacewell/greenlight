/** The options side by side as small stills, each with the mark it wears. A tap shows that one. */
import { useEffect, useRef } from 'react';
import type { Grade, Media } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { HeartSign } from '../heart/Heart.tsx';
import { GRADES } from './Grades.tsx';
import { Icon } from './icons.tsx';
import type { Options } from './marks.ts';
import { frameUrl } from './Moments.tsx';

const stillOf = (media: Media) => (media.kind === 'video' ? frameUrl(media, 1) : thumbUrl(media.path, media.mtime));

interface Props { options: Options; wears: (Grade | undefined)[]; at: number; onShow: (at: number) => void }

export function MarkTiles({ options, wears, at, onShow }: Props) {
  const row = useRef<HTMLDivElement>(null);
  // With more options than fit, the one shown is brought into sight, in the row alone.
  useEffect(() => {
    const tile = row.current?.children[at] as HTMLElement | undefined;
    if (tile) row.current!.scrollLeft = tile.offsetLeft - (row.current!.clientWidth - tile.offsetWidth) / 2;
  }, [at]);
  return (
    <div className="tiles" ref={row} role="group" aria-label="Options">
      {options.map((o, i) => {
        const mark = GRADES.find((g) => g[0] === wears[i]);
        return (
          <button key={o.n} className={`${i === at ? 'here' : ''}${mark ? ` has-mark v-${mark[0]}` : ''}`} aria-pressed={i === at}
            aria-label={`Option ${o.n}, ${mark ? mark[1] : 'no mark'}`} onClick={() => onShow(i)}>
            {o.media.kind === 'audio' ? <span className="tile-still">Sound</span>
              : <img className="tile-still" src={stillOf(o.media)} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
            <HeartSign file={o.media.path} />
            <span className="wears"><b>{o.n}</b>{mark && <><Icon name={mark[2]} size={16} />{mark[1]}</>}</span>
          </button>
        );
      })}
    </div>
  );
}
