/** A picture that changes in its place: the next one is brought in first, so that nothing blinks and nothing half shows. */
import { useEffect, useState } from 'react';
import type { Pic } from '../../shared/right-now.ts';
import { thumbUrl } from '../api.ts';

export function LivePicture({ of, width, alt = '' }: { of?: Pic; width: number; alt?: string }) {
  const url = of && thumbUrl(of.path, of.mtime, width);
  const [shown, setShown] = useState<{ url: string; aspect: number }>();
  useEffect(() => {
    if (!url) { setShown(undefined); return; }
    let alive = true;
    const next = new Image();
    next.src = url;
    next.decode().then(() => { if (alive) setShown({ url, aspect: next.naturalWidth / next.naturalHeight }); }, () => { /* the one before stays */ });
    return () => { alive = false; };
  }, [url]);
  return (
    <span className="live-picture" style={shown && { '--aspect': shown.aspect } as React.CSSProperties}>
      {shown && <img key={shown.url} src={shown.url} alt={alt} />}
    </span>
  );
}
