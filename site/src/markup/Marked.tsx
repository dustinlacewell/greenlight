/** A frame or a picture they drew on and sent, small where they said it. Opened: OpenedMarked.tsx. */
import { pictureOf } from '../../shared/marked.ts';
import type { Entry } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { OpenLink } from '../things/OpenLink.tsx';
import { length } from '../ui/format.ts';

/** The second of the film they drew on, in words. */
export const markedAt = (e: Pick<Entry, 'note'>) => length(Math.floor(e.note?.second ?? 0));

export function MarkedFrame({ e }: { e: Pick<Entry, 'note'> }) {
  const picture = pictureOf(e.note?.marked);
  if (!picture) return null;
  return (
    <OpenLink thing={{ kind: 'marked', of: picture }} className="mk-small" title="See it large">
      <img src={thumbUrl(picture, undefined, 360)} alt="What you drew on" loading="lazy" decoding="async" />
      {e.note?.second !== undefined && <span>at {markedAt(e)}</span>}
    </OpenLink>
  );
}
