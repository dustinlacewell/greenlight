/** The three dots beside a name: what one does with the thing now and then. */
import { useEffect, useRef, useState } from 'react';
import { atHome } from '../../shared/home.ts';
import { post } from '../api.ts';
import { Menu, type Row, type Rows } from '../screen/Menu.tsx';
import { Sign } from '../screen/signs.tsx';
import type { Steering } from '../steering.ts';

/** glass.css lets a menu be as wide as its words; here it ends where the dots do */
const WIDE = 236;

/** Where the file lies on the disk of the house; only who sits there can open it. */
export const folderRow = (file: string | undefined, steering: Steering): Row[] => (file && atHome(location.hostname)
  ? [{ text: 'Show the file in its folder', do: () => { post('folder', { file }).catch(() => steering.fail('Could not open the folder')); } }] : []);

export function Dots({ rows }: { rows: Rows }) {
  const button = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ x: number; y: number }>();
  useEffect(() => {
    if (!at) return;
    const shut = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key !== 'Escape' : (e.target as HTMLElement).closest?.('.ed-menu, .sp-dots')) return;
      if (e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); }
      setAt(undefined);
    };
    addEventListener('pointerdown', shut, true);
    addEventListener('keydown', shut, true);
    addEventListener('resize', shut);
    return () => { removeEventListener('pointerdown', shut, true); removeEventListener('keydown', shut, true); removeEventListener('resize', shut); };
  }, [at]);
  if (!rows.length) return null;
  const press = () => { const { right, bottom } = button.current!.getBoundingClientRect(); setAt(at ? undefined : { x: right - WIDE, y: bottom + 6 }); };
  return (
    <>
      <button type="button" ref={button} className="sp-dots" title="More" aria-label="More" aria-haspopup="menu" aria-expanded={!!at} onClick={press}><Sign name="dots" /></button>
      {at && <Menu rows={rows} {...at} onShut={() => setAt(undefined)} />}
    </>
  );
}
