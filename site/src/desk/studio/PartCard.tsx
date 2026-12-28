/** One part we own, opened beside the wall: its proof large, where the film uses it, and its card. */
import type { StudioPageText, StudioPartDetail } from '../../../shared/types.ts';
import { AnyFile } from '../../things/AnyFile.tsx';
import { SayOn } from '../../things/SayOn.tsx';
import { Link } from '../../ui/Link.tsx';
import { hours } from '../../ui/format.ts';
import { Markdown } from '../../ui/Markdown.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { OWNED } from './address.ts';
import { useStudio } from './useStudio.ts';
import { Waiting } from './Waiting.tsx';

export function PartCard({ id, stamp }: { id: string; stamp: unknown }) {
  const { data, failed } = useStudio<StudioPartDetail>(`/api/studio/owned?part=${encodeURIComponent(id)}`, stamp);
  const card = data?.part.card;
  const page = useStudio<StudioPageText>(card ? `/api/studio/page?path=${encodeURIComponent(card)}` : undefined, stamp);
  return (
    <Panel main key={id} name={data?.part.title ?? 'A part'} icon="made" className="studio-reader own-card" help="The part’s own card, and where the film uses it."
      actions={<Link to={OWNED} className="button">Close</Link>}>
      {!data ? <Waiting failed={failed} /> : (
        <article className="studio-page">
          {data.part.picture && <div className="studio-proof"><AnyFile file={data.part.picture.path} v={data.part.picture.mtime} as="still" says={data.part.title} /></div>}
          <SayOn thing="film" called={`${data.part.title}, which we own`} file={data.part.picture?.path} />
          <h4>Used in</h4>
          {data.used.length ? <ul className="studio-used">{data.used.map((u) => <li key={u.path} title={u.path}>{u.title}</li>)}</ul>
            : <p className="nothing-yet">Not used in any shot yet.</p>}
          <h4>Its card</h4>
          {!card ? <p className="nothing-yet">No card.</p> : !page.data ? <Waiting failed={page.failed} /> : (
            <>
              <p className="studio-where">{card}</p>
              <Markdown text={hours(page.data.text)} />
            </>
          )}
        </article>
      )}
    </Panel>
  );
}
