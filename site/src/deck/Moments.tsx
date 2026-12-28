/** A film shown as moments of itself: whole frames at full width, one under the other, each with its stamp (stamps.ts). */
import type { FilmInfo, Media } from '../../shared/types.ts';
import { useState } from 'react';
import { HeartOver } from '../heart/Heart.tsx';
import { Icon } from './icons.tsx';
import { stampsOf } from './stamps.ts';
import { useFacts } from './useFacts.ts';

/** Which of the three moments are shown when there is room for so many. */
const SHOWN = [[1], [0, 2], [0, 1, 2]];

export const frameUrl = (media: Media, which: number) =>
  `/api/thumb?p=${encodeURIComponent(media.path)}&at=${which}&v=${Math.round(media.mtime)}&lit=1`;

/** As many as fit, never cropped. Pure. */
export function howMany(room: { width: number; height: number }, aspect: number): number {
  if (!room.width) return 1;
  return Math.max(1, Math.min(3, Math.floor((room.height + 2) / (room.width / aspect + 2))));
}

/** A frame that can't be made leaves its place dark, with no sign of a broken picture. */
const hide = (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.style.visibility = 'hidden'; };
const show = (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.style.visibility = ''; };

interface Props {
  media: Media;
  room: { width: number; height: number };
  /** `from`: where the tapped picture stands, so that the player can grow out of it */
  onPlay?: (second: number, from: DOMRect) => void;
  /** the first picture has come, or will not */
  onFirst?: () => void;
  /** beside the one in front: its first picture alone, so that a swipe finds something there */
  beside?: boolean;
}

export function Moments({ media, room, onPlay, onFirst, beside }: Props) {
  const info = useFacts<FilmInfo>('film', media.path);
  const aspect = info?.width && info.height ? info.width / info.height : 2.388;
  const shown = SHOWN[howMany(room, aspect) - 1];
  /** A low room (a phone on its side) makes the picture smaller, so that the words under it are seen too. */
  const tall = room.height > 80 && room.height < room.width / aspect ? room.height : undefined;
  // One picture first, the others when it has come: a slow line brings something to look at soonest.
  const first = shown.includes(1) ? 1 : shown[0];
  const [come, setCome] = useState('');
  const arrived = (which: number) => {
    if (which !== first) return;
    setCome(media.path);
    onFirst?.();
  };
  return (
    <div className="moments" style={tall ? { maxWidth: tall * aspect } : undefined}>
      {stampsOf(shown, info?.seconds).map(({ which, from, text, label }, i) => (
        <button key={which} className="moment" style={{ aspectRatio: aspect }} onClick={(e) => onPlay?.(from, e.currentTarget.getBoundingClientRect())}
          disabled={!onPlay} aria-label={label}>
          <img src={which === first || (!beside && come === media.path) ? frameUrl(media, which) : undefined} alt="" fetchPriority={which === first ? 'high' : 'low'}
            onError={(e) => { hide(e); arrived(which); }} onLoad={(e) => { show(e); arrived(which); }} />
          {onPlay && i === Math.floor((shown.length - 1) / 2) && <span className="play"><Icon name="play" size={30} /></span>}
          {text && <time>{text}</time>}
        </button>
      ))}
      {!beside && <HeartOver file={media.path} main />}
    </div>
  );
}
