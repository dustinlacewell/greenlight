/** Finds, each by its name with the sentence that says what it is. */
import type { Find } from '../../../server/departments/shapes.ts';
import { addressOf, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';

export const Finds = ({ finds, whose }: { finds: Find[]; whose?: Whose }) => (
  <ul className="dp-finds">
    {finds.map((f) => {
      const at = f.path && addressOf(f.path, whose);
      const what = <><b>{f.name}</b>{f.says && <span>{f.says}</span>}</>;
      return <li key={f.name}>{at ? <Go to={at}>{what}</Go> : what}</li>;
    })}
  </ul>
);
