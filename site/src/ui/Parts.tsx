/** A place and the lists in it: on the desk their names stand in a column at the left, on a phone as tabs above the list. */
import type { ReactNode } from 'react';
import { address } from '../route.ts';
import { listAt } from '../desk/shelves.ts';
import { Column, Room, type ColumnRow } from './Column.tsx';
import { PlaceTabs } from './PlaceTabs.tsx';
import { usePhone } from './useNarrow.ts';

interface Props {
  name: string;
  rows: ColumnRow[];
  on?: string;
  help: string;
  search?: ReactNode;
  /** what stands scrolls by itself, and fills all the room beside the names */
  whole?: boolean;
  /** a page below one of the lists: on a phone it has its own way back, and no tabs */
  below?: boolean;
  children: ReactNode;
}

const marksOf = (rows: ColumnRow[]) =>
  Object.fromEntries(rows.map((r) => [r.id, r.news ? <i className="news" title={r.news === 1 ? 'a new answer' : 'new answers'}>{r.news}</i> : null]));

export function Parts({ name, rows, on = '', help, search, whole, below, children }: Props) {
  const phone = usePhone();
  const at = listAt(address());
  const side = phone ? !below && <PlaceTabs pages={rows} on={on} marks={marksOf(rows)} /> : <Column name={name} rows={rows} on={on} search={search} help={help} />;
  if (whole) return <div className={phone ? 'place' : 'col-room'}>{side}{children}</div>;
  return phone ? <Room at={at}>{side}<div className="under-tabs">{children}</div></Room> : <Room at={at} side={side}>{children}</Room>;
}
