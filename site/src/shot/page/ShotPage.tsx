/** The page of a shot: the page of what has versions (VersionsPage.tsx), with its green light, its scene, and the pages about how it was made. */
import { useCallback, useState } from 'react';
import type { Shot } from '../../../shared/types.ts';
import { wayBack } from '../../element/address.ts';
import { production } from '../../production.ts';
import { Link } from '../../ui/Link.tsx';
import { GreenLight } from '../GreenLight.tsx';
import { Changes, type Changing } from './Changes.tsx';
import { More } from './More.tsx';
import { VersionsPage, type PageProps } from './VersionsPage.tsx';

export function ShotPage({ shot, ...page }: PageProps & { shot: Shot }) {
  const { film, index, steering } = page;
  const [changing, setChanging] = useState<Changing>();
  const address = useCallback((file: string) => `/shot/${encodeURIComponent(shot.id)}?v=${encodeURIComponent(file)}`, [shot.id]);
  // Only a choice that still waits is offered.
  const offer = film.waiting.some((w) => w.type === 'choice' && w.thing === shot.id) ? film.choices.find((c) => c.thing === shot.id) : undefined;
  const asksForLight = shot.state === 'planned' || shot.state === 'concept';
  return (
    <VersionsPage {...page} made={shot} kind="shot" address={address} way={wayBack(index, shot.id)}
      dots={(shelf, file) => <More film={film} shot={shot} shelf={shelf} file={file} steering={steering} elements={index.elements.length > 0} onChange={setChanging} />}
      changes={changing && <Changes what={changing} film={film} index={index} shot={shot} scene={index.sceneOf(shot.id)!} steering={steering} onDone={() => setChanging(undefined)} />}
      asks={(file) => !production.readonly && (offer || asksForLight) && (
        <div className="sp-asks">
          {offer && <Link className="sp-pick" to={`/choose/${encodeURIComponent(shot.id)}`}>Pick among {offer.options.length}</Link>}
          {asksForLight && <GreenLight shot={shot} steering={steering} bare={!!file} />}
        </div>
      )} />
  );
}
