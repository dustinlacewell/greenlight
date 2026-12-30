/** The models down, the efforts across: each pair that exists is a small key that stays down, with its lamp. Where a model lacks an effort, the field is empty. */
import { useRef } from 'react';
import { Key } from '../../console/Key.tsx';
import type { Models, Pair } from '../../../shared/models.ts';
import { gridOf, takesWords, type Cell, type GridRow } from './pair.ts';

interface Props { of: Models; wrong?: string; disabled?: boolean; onChoose: (pair: Pair) => void }

const STEP: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };

export function PairGrid({ of, wrong, disabled, onChoose }: Props) {
  const grid = useRef<HTMLDivElement>(null);
  const rows = gridOf(of);
  const go = (e: React.KeyboardEvent) => {
    const step = STEP[e.key];
    const here = (e.target as HTMLElement).closest<HTMLElement>('[data-at]');
    if (!step || !here) return;
    e.preventDefault();
    let [r, c] = here.dataset.at!.split(' ').map(Number);
    for (let i = 0; i < 12; i++) {
      [r, c] = [r + step[0], c + step[1]];
      const next = grid.current!.querySelector<HTMLElement>(`[data-at="${r} ${c}"], [data-at="${r} 0"][data-whole]`);
      if (next && next !== here) return next.focus();
    }
  };
  const one = (row: GridRow, r: number, cell: Cell, c: number) => (
    <Key key={cell.effort} data-at={`${r} ${c}`} data-whole={row.whole ? '' : undefined} on={cell.chosen} busy={cell.waits} lamp="when-down" disabled={disabled || row.small} className="dt-pair" role="radio" aria-pressed={undefined} aria-checked={cell.chosen}
      aria-label={cell.says} title={row.small ? `${cell.says}\nThe talk is too long for it. Compact it first.` : undefined} onClick={() => onChoose(cell.pair)} />
  );
  return (
    <div className="dt-grid" ref={grid} role="radiogroup" aria-label="Model and effort" onKeyDown={go} style={{ '--efforts': of.efforts.length } as React.CSSProperties}>
      <div className="dt-grid-head" aria-hidden="true">{of.efforts.map((e) => <span key={e.id} className={rows.some((r) => r.cells.some((c) => c?.chosen && c.effort === e.id)) ? 'is-at' : ''}>{e.name}</span>)}</div>
      {rows.map((row, r) => (
        <div key={row.id} className={`dt-grid-row${row.chosen ? ' is-at' : ''}${row.older && !rows[r - 1]?.older ? ' begins' : ''}${row.whole ? ' is-whole' : ''}`}>
          <b data-tip={row.about ? `${row.name}\n${row.about}` : undefined}>{row.name}</b>
          {row.whole ? one(row, r, row.whole, 0) : row.cells.map((cell, c) => (cell ? one(row, r, cell, c) : <i key={c} className="dt-pair-none" />))}
        </div>
      ))}
      <p className={wrong ? 'is-wrong' : ''} role="status">{wrong || takesWords(of)}</p>
    </div>
  );
}
