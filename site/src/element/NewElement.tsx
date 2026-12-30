/** A new element: its name and one sentence. While it is named, the close ones there already are stand beneath; they never stand in the way. */
import { useEffect, useState } from 'react';
import type { Index } from '../film-index.ts';
import { go } from '../route.ts';
import { ShotForm } from '../shot/ShotForm.tsx';
import type { Steering } from '../steering.ts';
import { Link } from '../ui/Link.tsx';
import { elementAddress } from './address.ts';
import { closeTo } from './search.ts';

export function NewElement({ index, steering, onDone }: { index: Index; steering: Steering; onDone: () => void }) {
  const [added, setAdded] = useState<string>();
  const there = !!added && !!index.element(added);
  // Its page is opened once the film knows it.
  useEffect(() => { if (there) go(elementAddress(added!)); }, [there, added]);
  const close = (name: string) => {
    const found = closeTo(index.elements, name);
    return found.length > 0 && (
      <div className="el-close">
        <span>Already there</span>
        <ul>{found.map((e) => <li key={e.id}><Link to={elementAddress(e.id)}>{e.name}</Link></li>)}</ul>
      </div>
    );
  };
  return (
    <div className="el-over"><div className="el-new">
      <ShotForm title="New element" start={{ name: '', line: '' }} action="Add" under={close} onCancel={onDone}
        onSave={async (words) => { if (!added) setAdded(await steering.apply({ op: 'addElement', ...words }, 'Added.')); }} />
    </div></div>
  );
}
