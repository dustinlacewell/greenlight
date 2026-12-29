/** What a remark is about, small beneath its words: the clip and its second, or the picture that was drawn on. A press brings it to the screen. */
import { useEffect, useSyncExternalStore } from 'react';
import { pictureOf } from '../../../shared/marked.ts';
import type { Said } from '../../../shared/threads.ts';
import type { Media } from '../../../shared/types.ts';
import { thumbUrl } from '../../api.ts';
import { clock } from '../../screen/clock.ts';
import { Face } from '../../screen/Face.tsx';
import { onSheets, RANK, sheetOf, wantSheet } from '../../screen/sheets.ts';

const WIDE = 760;
interface Props { media: Media; name: string; said: Pick<Said, 'second' | 'marked'>; onOpen: () => void }

export function Of({ media, name, said: { second, marked }, onOpen }: Props) {
  const drawn = pictureOf(marked);
  const film = media.kind === 'video';
  const at = film ? second : undefined;
  useEffect(() => { if (at !== undefined && !drawn && media.mtime) wantSheet(media, RANK.later); }, [media, at, drawn]);
  useSyncExternalStore(onSheets, () => at !== undefined && !!sheetOf(media), () => false);
  if (drawn) return <button type="button" className="sp-seen" title={name} onClick={onOpen}><img src={thumbUrl(drawn, undefined, WIDE)} alt="The picture with your drawing" loading="lazy" />{at !== undefined && <span>{clock(at)}</span>}</button>;
  return (
    <button type="button" className="sp-of" title={name} onClick={onOpen}>
      <i>{media.kind !== 'audio' && <Face film={media} second={at !== undefined && sheetOf(media) ? at : undefined} />}</i><b>{name}</b>{at !== undefined && <span>{clock(at)}</span>}
    </button>
  );
}
