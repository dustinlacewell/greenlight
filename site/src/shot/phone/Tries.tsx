/** The makers' other pictures and films, as a wall of small stills, the newest first. */
import type { Media } from '../../../shared/types.ts';
import { thumbUrl } from '../../api.ts';
import { HeartOn, HeartSign } from '../../heart/Heart.tsx';
import { when } from '../../ui/format.ts';

export function Tries({ media, chosen, onChoose }: { media: Media[]; chosen?: string; onChoose: (path: string) => void }) {
  return (
    <div className="tries">
      {media.map((m) => (
        <HeartOn key={m.path} file={m.path}>
        <button aria-current={m.path === chosen || undefined} aria-label={`${m.kind === 'video' ? 'A film' : 'A picture'}, made ${when(m.mtime)}`}
          onClick={() => onChoose(m.path)}>
          <img src={thumbUrl(m.path, m.mtime)} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
          {m.kind === 'video' && <i>▶{'\uFE0E'}</i>}
          <HeartSign file={m.path} />
        </button>
        </HeartOn>
      ))}
    </div>
  );
}
