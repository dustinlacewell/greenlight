/** What they built and can use again: its proof, its name, and one sentence. */
import type { Tool, Tools } from '../../../server/departments/shapes.ts';
import { thumbUrl } from '../../api.ts';
import { OWNED } from '../../desk/studio/address.ts';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { addressOf, type Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { partRow } from '../names.ts';
import { Waits } from '../Waits.tsx';

function One({ t, whose }: { t: Tool; whose: Whose }) {
  const words = <><b>{t.name}</b>{t.what && <span>{t.what}</span>}</>;
  const all = <>{t.picture && <img src={thumbUrl(t.picture.path, t.picture.mtime, 480)} alt="" loading="lazy" />}{words}</>;
  const at = t.path && addressOf(t.path, whose);
  if (at) return <Go to={at}>{all}</Go>;
  return t.picture ? <button type="button" onClick={() => open(fileThing(t.picture!.path, { name: t.name }))}>{all}</button> : <div>{words}</div>;
}

export function ToolsPart({ whose }: { whose: Whose }) {
  const asked = useDoor<Tools>(door.part(whose.id, 'tools'));
  if (!asked.got) return <Waits asked={asked} />;
  if (!asked.got.shelves.length) return <p className="nothing-yet">{partRow('tools').empty}</p>;
  return (
    <>
      {asked.got.shelves.map((s) => {
        const [shown, told] = [s.tools.filter((t) => t.picture), s.tools.filter((t) => !t.picture)];
        return (
          <section key={s.name} className="dp-shelf">
            <h2>{s.name} <small>{s.tools.length}</small></h2>
            {shown.length > 0 && <ul className="dp-tools">{shown.map((t) => <li key={t.id}><One t={t} whose={whose} /></li>)}</ul>}
            {told.length > 0 && <ul className="dp-lines">{told.map((t) => <li key={t.id}><One t={t} whose={whose} /></li>)}</ul>}
          </section>
        );
      })}
      <p><Go to={OWNED}>What all departments own together</Go></p>
    </>
  );
}
