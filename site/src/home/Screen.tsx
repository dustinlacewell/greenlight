/**
 * The picture or the film of a post, as wide as the column and in its own shape. A film plays where it stands, one at a
 * time; a second named beneath it leads there. A picture opens large.
 */
import { useState } from 'react';
import { fileUrl, thumbUrl } from '../api.ts';
import { Icon } from '../deck/icons.tsx';
import { HeartRow } from '../heart/Heart.tsx';
import { kindOfPath } from '../shot/kind.ts';
import { Playing, quietOthers } from '../shot/Playing.tsx';
import { nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import { useNarrow } from '../ui/useNarrow.ts';

interface Props { file: string; mtime?: number; /** the second it plays from; absent: it has not been started. A new object plays it anew. */ from?: { second?: number }; onPlay: (second?: number) => void }

export function Screen({ file, mtime, from, onPlay }: Props) {
  const name = nameOfFile(file, useHere().index);
  const width = useNarrow() ? 780 : 1280;
  const [gone, setGone] = useState(false);
  const kind = kindOfPath(file);
  if (kind === 'audio') return <HeartRow file={file}><audio controls preload="none" src={fileUrl(file, mtime)} onPlay={(e) => quietOthers(e.currentTarget)} /></HeartRow>;
  if (gone) return <p className="hm-gone">This {kind === 'video' ? 'film' : 'picture'} is no longer there.</p>;
  if (kind === 'video' && from) return <Playing className="hm-video" file={file} mtime={mtime} start={from.second} poster={thumbUrl(file, mtime, width)} onGone={() => setGone(true)} />;
  return (
    <button type="button" className="hm-screen" aria-label={kind === 'video' ? `Play ${name}` : `Open ${name} large`} onClick={() => (kind === 'video' ? onPlay() : open(fileThing(file)))}>
      <img src={thumbUrl(file, mtime, width)} alt="" loading="lazy" decoding="async" onError={() => setGone(true)} />
      {kind === 'video' && <span className="hm-play"><Icon name="play" size={28} /></span>}
    </button>
  );
}
