/**
 * A film as a visitor from outside gets it: YouTube's player, or a still with the way to YouTube. No film bytes
 * come from here. A player that can't load gives way to the still and the button.
 */
import { useState, type ReactNode } from 'react';
import type { Media } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { base } from '../ui/format.ts';
import { useNarrow } from '../ui/useNarrow.ts';
import type { Playback } from './playback.ts';
import type { Showing } from './showing.ts';
import { YouTubePlayer } from './YouTubePlayer.tsx';

interface Props {
  media: Media;
  screen: Exclude<Showing, { how: 'file' }>;
  onPlayback: (p: Playback | undefined) => void;
  onChange?: () => void;
  start?: number;
  children?: ReactNode;
}

export function AwayFilm({ media, screen, onPlayback, onChange, start, children }: Props) {
  const [failed, setFailed] = useState('');
  const [blank, setBlank] = useState(false);
  const width = useNarrow() ? 780 : 1280;
  const inPage = screen.how === 'player' && failed !== screen.id;
  return (
    <div className="away">
      {inPage ? (
        <YouTubePlayer key={screen.id} id={screen.id} title={base(media.path)} start={start} onPlayback={onPlayback} onChange={onChange}
          onFail={() => setFailed(screen.id)} />
      ) : (
        <div className={`still ${screen.how}`}>
          {!blank && <img src={thumbUrl(media.path, media.mtime, width)} alt={base(media.path)} onError={() => setBlank(true)} />}
          {screen.how === 'absent' && <p className="not-yet">Not on YouTube yet.<br />It plays on the computer at home.</p>}
        </div>
      )}
      {screen.how !== 'absent' && (
        <div className="away-bar">
          {children}
          <a className={inPage ? 'open-yt' : 'button watch'} href={screen.url} target="_blank" rel="noopener noreferrer">
            {inPage ? 'Open in YouTube' : 'Watch on YouTube'}
          </a>
        </div>
      )}
    </div>
  );
}
