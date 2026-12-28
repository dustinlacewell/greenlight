/** One page, to be read: its title, its words at a comfortable measure, and the pages it stands among beside it. */
import { DIR, isIn } from '../../../shared/folders.ts';
import type { Page } from '../../../server/departments/shapes.ts';
import { thumbUrl } from '../../api.ts';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { addressOf, type Whose } from '../address.ts';
import { CraftPage } from '../craft/CraftPage.tsx';
import { door, useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { Title } from '../Title.tsx';
import { Waits } from '../Waits.tsx';
import { Prose } from './Prose.tsx';

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function PagePart({ path, whose }: { path: string; whose?: Whose }) {
  const asked = useDoor<Page>(path.startsWith(`${DIR.areas}/`) ? door.work(path) : door.page(path));
  const page = asked.got;
  if (!page) return <Waits asked={asked} />;
  if (page.craft) return <CraftPage page={page} craft={page.craft} whose={whose} />;
  const at = page.among?.pages.findIndex((p) => p.path === page.path) ?? -1;
  const next = page.among?.pages[at + 1];
  const ours = !isIn(path, DIR.knowledge);
  return (
    <div className={page.among ? 'dp-read' : 'dp-read alone'}>
      <article>
        <Title says={page.title} />
        {page.what && <p className="dp-what">{upper(page.what)}</p>}
        {page.picture && <button type="button" className="dp-figure" onClick={() => open(fileThing(page.picture!.path, { name: page.title }))}><img src={thumbUrl(page.picture.path, page.picture.mtime, 960)} alt={`Proof picture: ${page.title}`} /></button>}
        <Prose text={page.text} links={page.links ?? {}} whose={whose} ours={ours} />
        {next && <Go to={addressOf(next.path, whose)!} className="dp-next"><small>Next page</small>{next.title}</Go>}
      </article>
      {page.among && (
        <aside aria-label="Pages beside this one">
          <h2>{page.among.name || 'Beside this page'}</h2>
          <ul>{page.among.pages.map((p) => <li key={p.path}><Go to={addressOf(p.path, whose)!} aria-current={p.path === page.path ? 'page' : undefined}>{p.title}</Go></li>)}</ul>
        </aside>
      )}
    </div>
  );
}
