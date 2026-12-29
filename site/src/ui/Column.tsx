/** A place with parts: a fixed column with its name, its search and its parts one below the other, and beside it the part that is open. On a phone the parts are a page of their own, and each opens over it. */
import { useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import '../styles/column.css';
import { Link } from './Link.tsx';
import { useScroll } from './useScroll.ts';

/** `news`: how much of it they have not seen. `under`: what stands below the row while it is open. */
export interface ColumnRow { id: string; to: string; name: string; count?: number; news?: number; under?: ReactNode }
type Way = (props: ComponentPropsWithRef<'a'> & { to: string }) => ReactNode;
interface RowsProps { rows: ColumnRow[]; on?: string; /** what leads from row to row, where that is more than a link */ by?: Way }

export const Rows = ({ rows, on, by: To = Link }: RowsProps) => (
  <ul className="col-rows">
    {rows.map(({ id, to, name, count, news, under }) => (
      <li key={id}>
        <To to={to} aria-current={on === id ? 'page' : undefined} className={count === 0 ? 'none' : undefined}>
          <span>{name}</span>{news ? <b title={news === 1 ? 'a new answer' : 'new answers'}>{news}</b> : count !== undefined && <small>{count}</small>}
        </To>
        {under}
      </li>
    ))}
  </ul>
);

interface Props extends RowsProps { name: string; up?: ReactNode; search?: ReactNode; foot?: ReactNode; help?: string }

export const Column = ({ name, up, search, foot, help, ...rows }: Props) => (
  <nav className="col-side" aria-label={name} data-help={help}>
    {up}
    <h2 className="panel-name">{name}</h2>
    {search}
    <Rows {...rows} />
    {foot && <div className="col-foot">{foot}</div>}
  </nav>
);

/** `at`: the address of the page in it, so that Back finds it where it was left. */
interface RoomProps { at: string; /** none on a phone, where one thing is open at a time */ side?: ReactNode; children: ReactNode }
export function Room({ at, side, children }: RoomProps) {
  const main = useRef<HTMLDivElement>(null);
  useScroll(main, at);
  return <div className={side ? 'col-room' : 'col-room alone'}>{side}<div className="col-main" ref={main}>{children}</div></div>;
}
