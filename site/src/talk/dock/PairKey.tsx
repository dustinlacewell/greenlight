/** The first key of the dock: the model the director works with, and its effort. Pressed, the grid of both. */
import { useState } from 'react';
import { Key } from '../../console/Key.tsx';
import { useSlab } from '../../console/useSlab.ts';
import type { Models, Pair } from '../../../shared/models.ts';
import { pairWords } from './pair.ts';
import { PairGrid } from './PairGrid.tsx';

interface Props { of?: Models; told?: { model?: string; effort?: string }; disabled?: boolean; onChoose: (pair: Pair) => Promise<void> }

export function PairKey({ of, told, disabled, onChoose }: Props) {
  const rows = of?.models.length ?? 0;
  const { ofKey, ofSlab } = useSlab(92 + 46 * (of?.efforts.length ?? 0) + 24, 74 + rows * 32);
  const [wrong, setWrong] = useState('');
  const { model, effort } = pairWords(of, told);
  const choose = (pair: Pair) => { setWrong(''); void onChoose(pair).catch((e: Error) => setWrong(e.message)); };
  return (
    <>
      <Key {...ofKey} className="dt-pair-key" disabled={!rows} aria-label={`Model and effort: ${model} ${effort}`} title="Model and effort"><b>{model}</b><small>{effort}</small></Key>
      {of && <div {...ofSlab} aria-label="Model and effort" className="slab dt-pairs"><PairGrid of={of} wrong={wrong} disabled={disabled} onChoose={choose} /></div>}
    </>
  );
}
