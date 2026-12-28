/** The pictures they sent, small beside their words. One tap shows it large. */
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { Thumb } from '../ui/Thumb.tsx';

export function SentPictures({ of }: { of?: string[] }) {
  if (!of?.length) return null;
  return (
    <div className="pics sent" data-sideways aria-label="The pictures you sent with it">
      {of.map((p, i) => <OpenLink key={p} thing={fileThing(p, { name: 'A picture you sent' })} title={`Picture ${i + 1}. Open it large.`}><Thumb path={p} width={360} /></OpenLink>)}
    </div>
  );
}
