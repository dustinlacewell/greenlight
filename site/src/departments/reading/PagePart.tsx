/** One page, to be read: its title, its words at a comfortable measure, and beside it the pages it stands among. */
import { useRef } from 'react';
import { DIR, isIn } from '../../../shared/folders.ts';
import type { Page } from '../../../server/departments/shapes.ts';
import { thumbUrl } from '../../api.ts';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { PartHead } from '../../ui/PartHead.tsx';
import type { Whose } from '../address.ts';
import { CraftPage } from '../craft/CraftPage.tsx';
import { door, useDoor } from '../data.ts';
import { Waits } from '../Waits.tsx';
import { Browse } from './Browse.tsx';
import { Prose } from './Prose.tsx';

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const Words = ({ page, whose }: { page: Page; whose?: Whose }) => (
  <article className="dp-words">
    <PartHead name={page.title} />
    {page.what && <p className="dp-what">{upper(page.what)}</p>}
    {page.picture && <button type="button" className="dp-figure" onClick={() => open(fileThing(page.picture!.path, { name: page.title }))}><img src={thumbUrl(page.picture.path, page.picture.mtime, 960)} alt={`Proof picture: ${page.title}`} /></button>}
    <Prose text={page.text} links={page.links ?? {}} whose={whose} ours={!isIn(page.path, DIR.knowledge)} />
  </article>
);

export function PagePart({ path, whose }: { path: string; whose?: Whose }) {
  const asked = useDoor<Page>(path.startsWith(`${DIR.areas}/`) ? door.work(path) : door.page(path, whose?.id));
  // The last page stands until the next has come: who goes through them sees no empty one between.
  const last = useRef<Page>(undefined);
  if (asked.got) last.current = asked.got;
  const page = asked.got ?? (asked.none || asked.lost ? undefined : last.current);
  if (!page) return <Waits asked={asked} />;
  return (
    <div className={page.among ? 'dp-read' : 'dp-read alone'}>
      {page.craft ? <CraftPage key={page.path} page={page} craft={page.craft} whose={whose} /> : <Words key={page.path} page={page} whose={whose} />}
      {page.among && <Browse among={page.among} path={page.path} whose={whose} />}
    </div>
  );
}
