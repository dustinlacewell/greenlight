/** The page of an element: the page of what has versions (shot/page/VersionsPage.tsx), with the way one came to it, and its own dots. */
import { useCallback, useState } from 'react';
import type { Element } from '../../shared/types.ts';
import { production } from '../production.ts';
import { Dots, folderRow } from '../room/Dots.tsx';
import type { Rows } from '../screen/Menu.tsx';
import { VersionsPage, type PageProps } from '../shot/page/VersionsPage.tsx';
import { Link } from '../ui/Link.tsx';
import { elementAddress, wayBack } from './address.ts';
import { ChangeElement } from './ChangeElement.tsx';
import { MadeWith } from './MadeWith.tsx';

export function ElementPage({ element, ...page }: PageProps & { element: Element }) {
  const { film, index, route, steering } = page;
  const [changing, setChanging] = useState<'words' | 'uses'>();
  const from = route.query.getAll('from');
  const came = from.join('\n');
  const address = useCallback((file: string) => elementAddress(element.id, from, file), [element.id, came]);
  const mayChange = film.editable && !production.readonly;
  const offer = film.waiting.some((w) => w.type === 'choice' && w.thing === element.id) ? film.choices.find((c) => c.thing === element.id) : undefined;
  const changes: Rows = mayChange ? [{ text: 'Change the name or the line', do: () => setChanging('words') },
    ...(index.elements.length > 1 ? [{ text: 'What it is made with', do: () => setChanging('uses') }] : [])] : [];
  const rows = (file?: string): Rows => {
    const folder = folderRow(file, steering);
    return [...changes, ...(changes.length && folder.length ? [null] : []), ...folder];
  };
  const done = () => setChanging(undefined);
  return (
    <VersionsPage {...page} made={element} kind="element" address={address} from={from} way={wayBack(index, element.id, from)} unmade="Nothing made yet"
      dots={(_, file) => <Dots rows={rows(file)} />}
      changes={changing && (
        <div className="sp-changes">
          {changing === 'words' ? <ChangeElement element={element} steering={steering} onDone={done} /> : <MadeWith index={index} made={element} steering={steering} onDone={done} />}
        </div>
      )}
      asks={() => offer && !production.readonly && <div className="sp-asks"><Link className="sp-pick" to={`/choose/${encodeURIComponent(element.id)}`}>Pick among {offer.options.length}</Link></div>} />
  );
}
