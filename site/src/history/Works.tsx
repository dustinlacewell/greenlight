/** What they loved and liked on a day, large enough to know again, each by its name. */
import { useState } from 'react';
import type { Work } from '../../shared/history.ts';
import { Plate } from '../lines/Plate.tsx';
import { nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { Link } from '../ui/Link.tsx';
import { Mark } from '../ui/Mark.tsx';
import { historyAt, type At } from './address.ts';

const FIRST = 8;

export function Works({ works, at }: { works: Work[]; at: At }) {
  const { index } = useHere();
  const [all, setAll] = useState(false);
  if (!works.length) return null;
  const shown = all ? works : works.slice(0, FIRST);
  return (
    <section className="hy-works" aria-label="What you loved and liked">
      <h2>What you loved and liked</h2>
      <ul>
        {shown.map((w) => {
          const name = w.name ?? nameOfFile(w.file.path, index);
          return (
            <li key={w.file.path}>
              <Plate shot={w.file} name={name} width={360} />
              <Link to={historyAt({ ...at, row: w.row, message: undefined })}>{name}</Link>
              <Mark grade={w.grade} />
            </li>
          );
        })}
      </ul>
      {shown.length < works.length && <button type="button" onClick={() => setAll(true)}>Show all {works.length}</button>}
    </section>
  );
}
