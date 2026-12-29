/** The three dots beside the name of a shot: what one does with it now and then, and the ways to its other pages. A row stands there only where it leads somewhere. */
import { useEffect, useRef, useState } from 'react';
import { atHome } from '../../../shared/home.ts';
import type { Shot, State } from '../../../shared/types.ts';
import { post } from '../../api.ts';
import { playUrl } from '../../desk/play/PlayTab.tsx';
import { strangerUrl } from '../../desk/stranger/StrangerTab.tsx';
import { useStudio } from '../../desk/studio/useStudio.ts';
import { production } from '../../production.ts';
import { go } from '../../route.ts';
import { Menu, type Row, type Rows } from '../../screen/Menu.tsx';
import { Sign } from '../../screen/signs.tsx';
import type { Steering } from '../../steering.ts';
import { usePhone } from '../../ui/useNarrow.ts';
import type { Changing } from './Changes.tsx';
import type { Shelf } from './shelf.ts';

/** The version on the screen beside the current one; the current one beside the newest of the others. */
export function pairOf({ versions }: Shelf, file: string | undefined): [string, string] | undefined {
  const paths = versions.map((t) => t.media.path);
  const current = versions.find((t) => t.version!.current)?.media.path ?? paths[0];
  const one = file && paths.includes(file) ? file : current;
  const other = one === current ? paths.find((p) => p !== one) : current;
  return one && other ? [one, other] : undefined;
}

/** glass.css lets a menu be as wide as its words; here it ends where the dots do */
const WIDE = 236;
interface Props { film: State; shot: Shot; shelf: Shelf; file?: string; steering: Steering; onChange: (what: Changing) => void }

function useRows({ film, shot, shelf, file, steering, onChange }: Props): Rows {
  const here = `/shot/${encodeURIComponent(shot.id)}`;
  const has = (url: string) => !!useStudio<{ has: boolean }>(`${url}?has`).data?.has;
  const [made, played, watched] = [has(`/api/studio/made/${encodeURIComponent(shot.id)}`), has(playUrl(shot.id)), has(strangerUrl(shot.id))];
  /** the page of how it was made is laid out for a desk */
  const phone = usePhone();
  const pair = pairOf(shelf, file);
  const next = film.next.includes(shot.id);
  const row = (there: unknown, text: string, act: () => void): Row[] => (there ? [{ text, do: act }] : []);
  const mayChange = film.editable && !production.readonly;
  const groups = [
    [...row(mayChange, 'Change the name or the line', () => onChange('words')), ...row(mayChange && shot.state !== 'dropped', 'Move to another scene', () => onChange('scene')),
      ...row(mayChange, next ? 'Do not make this next' : 'Make this next', () => void steering.apply({ op: 'next', list: next ? film.next.filter((x) => x !== shot.id) : [...film.next, shot.id] },
        next ? 'Not asked for next any more.' : 'Asked for next.'))],
    [...row(pair, 'Side by side', () => go(`${here}/compare?${pair!.map((p) => `v=${encodeURIComponent(p)}`).join('&')}`)), ...row(made && !phone, 'How it was made', () => go(`${here}?made`)),
      ...row(played, 'Play how it was made', () => go(`${here}?play`)), ...row(watched, 'What strangers saw', () => go(`${here}?stranger${file ? `=${encodeURIComponent(file)}` : ''}`))],
    row(file && atHome(location.hostname), 'Show the file in its folder', () => { post('folder', { file }).catch(() => steering.say('It could not be shown.')); }),
  ].filter((g) => g.length);
  return groups.flatMap((g, i) => (i ? [null, ...g] : g));
}

export function More(props: Props) {
  const rows = useRows(props);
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
      <button ref={button} className="sp-dots" title="More" aria-label="More" aria-haspopup="menu" aria-expanded={!!at} onClick={press}><Sign name="dots" /></button>
      {at && <Menu rows={rows} {...at} onShut={() => setAt(undefined)} />}
    </>
  );
}
