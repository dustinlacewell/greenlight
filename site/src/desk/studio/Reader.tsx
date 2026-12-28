/** One page of the crew, opened to be read. Where it lies stands small and grey under its head. */
import type { StudioPageText } from '../../../shared/types.ts';
import { hours, when } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { Markdown } from '../../ui/Markdown.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { Conversation } from './Conversation.tsx';
import { Outcome } from './Outcome.tsx';
import { useStudio } from './useStudio.ts';
import { Waiting } from './Waiting.tsx';

/** `close`: the address without this page. */
export function Reader({ path, close, stamp }: { path: string; close: string; stamp: unknown }) {
  const { data, failed } = useStudio<StudioPageText>(`/api/studio/page?path=${encodeURIComponent(path)}`, stamp);
  return (
    <Panel main key={path} name={data?.title ?? 'A page'} icon={data?.turns ? 'words' : 'made'} className="studio-reader"
      help={data?.turns ? 'A talk, word for word: the director on the left, the maker on the right.' : 'The page, as it stands on the disk.'}
      actions={<Link to={close} className="button">Close</Link>}>
      {!data ? <Waiting failed={failed} /> : (
        <article className="studio-page">
          {!data.turns && <p className="studio-where">{data.path} · written {when(data.mtime)}</p>}
          {data.talk && <Outcome talk={data.talk} />}
          {data.turns ? <Conversation turns={data.turns} /> : (
            <>
              {data.what && <p className="studio-what">{data.what}</p>}
              <Markdown text={hours(data.text)} />
            </>
          )}
        </article>
      )}
    </Panel>
  );
}
