import { useState } from 'react';
import type { Media } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { HeartSign } from '../heart/Heart.tsx';
import { useNarrow } from './useNarrow.ts';

/**
 * A small picture in a box of fixed shape: nothing moves when it arrives. `width`: about as wide as it is shown, in the
 * screen's own dots. A phone never shows more than its own width, so it never asks for more. `bare`: without the sign of a heart.
 */
export function Thumb({ path, v, media, width = 360, bare }: { path?: string; v?: number; media?: Media; width?: number; bare?: boolean }) {
  const file = media?.path ?? path;
  const [failed, setFailed] = useState('');
  const sized = useNarrow() ? Math.min(width, 780) : width;
  if (!file) return <span className="thumb empty" />;
  const sound = /\.(wav|mp3|ogg|flac)$/i.test(file);
  const film = /\.(mp4|webm|mov)$/i.test(file);
  return (
    <span className={`thumb${film ? ' film' : ''}`}>
      {sound || failed === file ? <em>{sound ? 'sound' : 'no picture'}</em>
        : <img src={thumbUrl(file, media?.mtime ?? v, sized)} alt="" loading="lazy" decoding="async" onError={() => setFailed(file)} />}
      {!bare && <HeartSign file={file} />}
    </span>
  );
}
