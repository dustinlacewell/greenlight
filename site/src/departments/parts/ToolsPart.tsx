/** What they built and can use again: its proof, its name, and one sentence. */
import type { Tool, Tools } from '../../../server/departments/shapes.ts';
import { OWNED } from '../../desk/studio/address.ts';
import { FileCard } from '../../things/FileCard.tsx';
import { addressOf, type Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { partRow } from '../names.ts';
import { Waits } from '../Waits.tsx';
import { PageCard } from './PageCard.tsx';

function One({ t, whose }: { t: Tool; whose: Whose }) {
  const at = t.path && addressOf(t.path, whose);
  if (at) return <PageCard to={at} name={t.name} what={t.what} picture={t.picture} />;
  if (t.picture) return <FileCard file={t.picture.path} mtime={t.picture.mtime} name={t.name}>{t.what && <p className="card-says">{t.what}</p>}</FileCard>;
  return <div className="dp-line"><b>{t.name}</b>{t.what && <span>{t.what}</span>}</div>;
}

export function ToolsPart({ whose }: { whose: Whose }) {
  const asked = useDoor<Tools>(door.part(whose.id, 'tools'));
  if (!asked.got) return <Waits asked={asked} />;
  const list = (tools: Tool[], look: string) => tools.length > 0 && <ul className={look}>{tools.map((t) => <li key={t.id}><One t={t} whose={whose} /></li>)}</ul>;
  return (
    <>
      {!asked.got.shelves.length && <p className="part-none">{partRow('tools').empty}</p>}
      {asked.got.shelves.map((s) => (
        <section key={s.name} className="part-group">
          <h2>{s.name} <small>{s.tools.length}</small></h2>
          {list(s.tools.filter((t) => t.picture), 'ed-set')}
          {list(s.tools.filter((t) => !t.picture), 'dp-lines')}
        </section>
      ))}
      <Go to={OWNED} className="part-row dp-known"><b>What all departments own together</b></Go>
    </>
  );
}
