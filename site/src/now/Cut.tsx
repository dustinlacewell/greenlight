/** A sentence that is cut to some lines on a phone, and stands whole once it is pressed. */
import { useState } from 'react';

export function Cut({ children, className }: { children: string; className: string }) {
  const [whole, setWhole] = useState(false);
  return <p className={`${className} cut${whole ? ' whole' : ''}`} onClick={() => setWhole(!whole)}>{children}</p>;
}
