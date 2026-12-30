/** The elements: one grid, the newest work first, and one search over all that is known of them. */
import { useLayoutEffect, useMemo, useState } from 'react';
import { shotVersions } from '../../shared/takes.ts';
import { keeper } from '../cut/keeper.ts';
import { useKeeper } from '../cut/useKeeper.ts';
import { production } from '../production.ts';
import { address, go } from '../route.ts';
import { Card } from '../screen/Card.tsx';
import type { PageProps } from '../shot/page/VersionsPage.tsx';
import { Room } from '../ui/Column.tsx';
import { PartHead } from '../ui/PartHead.tsx';
import { elementAddress, ELEMENTS } from './address.ts';
import { NewElement } from './NewElement.tsx';
import { searched } from './search.ts';
import { faceOf, newestElements } from './versions.ts';
import '../styles/elements.css';

const counted = (n: number): string => (n === 0 ? 'No version yet' : n === 1 ? '1 version' : `${n} versions`);

export function ElementsPage({ film, index, route, steering }: PageProps) {
  useKeeper();
  useLayoutEffect(() => keeper.arrive(film.cut), [film.cut]);
  const { stands } = keeper.version ? keeper.now : film.cut;
  const [adding, setAdding] = useState(false);
  const typed = route.query.get('q') ?? '';
  const all = useMemo(() => newestElements(index.elements, stands), [index, stands]);
  const found = searched(all, index, typed);
  const mayAdd = film.editable && !production.readonly;
  return (
    <Room at={address()}><div data-help="What the shots are made with">
      <PartHead name="Elements" count={all.length || undefined}>
        {all.length > 0 && <input type="search" value={typed} placeholder="Find an element" aria-label="Find an element"
          onChange={(e) => go(e.target.value ? `${ELEMENTS}?q=${encodeURIComponent(e.target.value)}` : ELEMENTS, true)} />}
        {mayAdd && <button type="button" className="part-do" aria-expanded={adding} onClick={() => setAdding(!adding)}>New element</button>}
      </PartHead>
      {adding && <NewElement index={index} steering={steering} onDone={() => setAdding(false)} />}
      {found.length > 0 ? (
        <ul className="ed-set el-set">
          {found.map((e) => (
            <li key={e.id}><Card media={faceOf(e, stands)} name={e.name} title={e.line || e.name} line={counted(shotVersions(e, stands).length)}
              onOpen={() => go(elementAddress(e.id))} /></li>
          ))}
        </ul>
      ) : <p className="part-none">{all.length ? 'No element has these words.' : 'No elements yet.'}</p>}
    </div></Room>
  );
}
