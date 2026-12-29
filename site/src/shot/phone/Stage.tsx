/** The picture at the top, which stays: a film that one tap plays, a picture to look closer at, or a sound. */
import { useState, type RefObject } from 'react';
import type { FilmInfo, Media } from '../../../shared/types.ts';
import { fileUrl, thumbUrl } from '../../api.ts';
import { frameUrl } from '../../deck/Moments.tsx';
import type { Wide } from '../../deck/Rail.tsx';
import { Screen, type ScreenHandle } from '../../deck/Screen.tsx';
import { Icon } from '../../deck/icons.tsx';
import { HeartOver, HeartRow } from '../../heart/Heart.tsx';
import { MarkPicture } from '../../markup/MarkFrame.tsx';
import { useFacts } from '../../deck/useFacts.ts';
import { length } from '../../ui/format.ts';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';

interface Props {
  media: Media; screen: RefObject<ScreenHandle | null>; from?: number; /** the second a link asked for: its still stands there, and a tap plays from it */ at?: number; onPlay: (second: number) => void; wide: Wide
}

export function Stage({ media, screen, from, at = 0, onPlay, wide }: Props) {
  const info = useFacts<FilmInfo>('film', media.kind === 'video' ? media.path : undefined);
  const [gone, setGone] = useState(false);
  const aspect = info?.width && info.height ? info.width / info.height : 16 / 9;
  if (media.kind === 'audio') return <div className="stage-phone sound"><HeartRow file={media.path} main><audio controls preload="metadata" src={fileUrl(media.path, media.mtime)} /></HeartRow></div>;
  const lost = () => setGone(true);
  return (
    <div className="stage-phone">
      {from === undefined && (
        <button className="face" style={{ aspectRatio: aspect }} onClick={() => (media.kind === 'video' ? onPlay(at) : open(fileThing(media.path)))}
          aria-label={media.kind === 'video' ? 'Play' : 'Look closer'}>
          {gone ? <span className="gone">No still of this one could be made.</span>
            : <img src={media.kind === 'video' ? frameUrl(media, at || 1) : thumbUrl(media.path, media.mtime, 780)} alt="" onError={lost} />}
          {media.kind === 'video' && <span className="play"><Icon name="play" size={30} /></span>}
          {!!info?.seconds && <time>{length(info.seconds)}</time>}
        </button>
      )}
      {from === undefined && media.kind === 'video' && <HeartOver file={media.path} main />}
      {media.kind === 'image' && <MarkPicture file={media.path} />}
      {media.kind === 'video' && <Screen ref={screen} media={media} second={from} warm wide={wide} />}
    </div>
  );
}
