/** A small picture of a file. A plot on white paper is held back, or it is the loudest thing on the wall. */
import { useState, type SyntheticEvent } from 'react';
import { thumbUrl } from '../../api.ts';
import { hide } from './faceUrl.ts';
import { Wave } from './Wave.tsx';

/** Above this mean light, of 255, a picture is mostly paper. */
const PAPER = 165;

function isPaper(img: HTMLImageElement): boolean {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const to = canvas.getContext('2d', { willReadFrequently: true });
  if (!to) return false;
  to.drawImage(img, 0, 0, 8, 8);
  const dots = to.getImageData(0, 0, 8, 8).data;
  let light = 0;
  for (let i = 0; i < dots.length; i += 4) light += 0.299 * dots[i] + 0.587 * dots[i + 1] + 0.114 * dots[i + 2];
  return light / 64 > PAPER;
}

export function Face({ path, v, width }: { path: string; v?: number; width: number }) {
  const [paper, setPaper] = useState(false);
  if (/\.(wav|mp3|ogg|flac)$/i.test(path)) return <Wave path={path} v={v} />;
  const loaded = (e: SyntheticEvent<HTMLImageElement>) => setPaper(isPaper(e.currentTarget));
  return <img className={paper ? 'paper' : undefined} src={thumbUrl(path, v, width)} alt="" loading="lazy" decoding="async" onLoad={loaded} onError={hide} />;
}
