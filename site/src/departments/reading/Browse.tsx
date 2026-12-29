/** The pages one stands among, beside the one that is open: which of them it is, the one before and the next, and all of them. The arrow keys go through them. */
import { useEffect, type ComponentPropsWithRef, type MouseEvent } from 'react';
import type { Among } from '../../../server/departments/shapes.ts';
import { faceUrl } from '../../screen/sheets.ts';
import { nextIn } from '../../things/along.ts';
import { go } from '../../route.ts';
import { addressOf, type Whose } from '../address.ts';
import { mediaOfPic } from '../shot-of.ts';

const pathsOf = (among?: Among) => (among?.shelves ?? []).flatMap((s) => s.pages.map((p) => p.path));

/** Another one stands in the place of this one: Back leads to where one came from, not through all of them. */
const turnTo = (to: string) => go(to, true, history.state);

function To({ to, ...rest }: ComponentPropsWithRef<'a'> & { to: string }) {
  const press = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    turnTo(to);
  };
  return <a {...rest} href={to} onClick={press} />;
}

function useTurning(before?: string, next?: string): void {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const to = e.key === 'ArrowLeft' ? before : e.key === 'ArrowRight' ? next : undefined;
      if (!to || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || document.querySelector('.lightbox, .help, .thing')
        || (e.target as HTMLElement).closest('input, textarea, select, video, audio')) return;
      e.preventDefault();
      turnTo(to);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [before, next]);
}

const Turn = ({ to, says, children }: { to?: string; says: string; children: string }) =>
  (to ? <To to={to} aria-label={says} title={says}>{children}</To> : <span aria-hidden="true">{children}</span>);

/** In its own list only: on a phone the list stands below the page, and the page begins at its top. */
function inSight(row: HTMLAnchorElement | null): void {
  const list = row?.closest<HTMLElement>('.dp-among');
  if (!row || !list) return;
  const [r, l] = [row.getBoundingClientRect(), list.getBoundingClientRect()];
  if (r.top < l.top || r.bottom > l.bottom) list.scrollTop += r.top - l.top - l.height / 3;
}

export function Browse({ among, path, whose }: { among: Among; path: string; whose?: Whose }) {
  const all = pathsOf(among);
  const at = (by: number) => { const to = nextIn(all, path, by); return to && addressOf(to, whose); };
  const [before, next] = [at(-1), at(1)];
  useTurning(before, next);
  return (
    <aside className="dp-browse" aria-label={among.name || 'Pages beside this one'}>
      <header><h2>{among.name || 'Beside this page'}</h2><small>{all.indexOf(path) + 1} of {all.length}</small><Turn to={before} says="The one before (←)">‹</Turn><Turn to={next} says="The next (→)">›</Turn></header>
      <div className="dp-among" key={among.name}>
        {among.shelves.map((s) => (
          <section key={s.name}>
            {s.name && s.name !== among.name && <h3>{s.name}</h3>}
            <ul>
              {s.pages.map((p) => (
                <li key={p.path}>
                  <To to={addressOf(p.path, whose)!} aria-current={p.path === path ? 'page' : undefined} ref={p.path === path ? inSight : undefined}>
                    {p.picture && <img src={faceUrl(mediaOfPic(p.picture))} alt="" loading="lazy" />}<span>{p.title}</span>
                  </To>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
