/** What somebody wrote about a thing; of a long one four lines, and the rest once it is asked for. */
import { useState } from 'react';

const LONG = 220;

export function LongLine({ line }: { line: string }) {
  const [whole, setWhole] = useState(false);
  const long = line.length > LONG;
  return <><p className={long && !whole ? 'long' : ''}>{line}</p>{long && <button type="button" className="sp-more" onClick={() => setWhole(!whole)}>{whole ? 'Less' : 'More'}</button>}</>;
}
