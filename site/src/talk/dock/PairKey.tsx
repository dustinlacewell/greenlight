/** With what the director works: the model and its effort, as words on the dock. Pressed, the grid of both. */
import { useState } from 'react';
import { Act } from '../../console/Act.tsx';
import { useSlab } from '../../console/useSlab.ts';
import { Icon } from '../../deck/icons.tsx';
import type { Models, Pair } from '../../../shared/models.ts';
import { pairWords } from './pair.ts';
import { PairGrid } from './PairGrid.tsx';

interface Props { of?: Models; told?: { model?: string; effort?: string }; disabled?: boolean; onChoose: (pair: Pair) => Promise<void> }

export const PairWords = ({ model, effort }: { model: string; effort: string }) => <><b>{model}</b><small>{effort}</small><Icon name="pick" size={13} /></>;

export function PairKey({ of, told, disabled, onChoose }: Props) {
  const rows = of?.models.length ?? 0;
  const { ofKey: { dark: _, on, ...ofKey }, ofSlab } = useSlab(108 + 38 * (of?.efforts.length ?? 0), 62 + rows * 28);
  const [wrong, setWrong] = useState('');
  const { model, effort } = pairWords(of, told);
  const choose = (pair: Pair) => { setWrong(''); void onChoose(pair).catch((e: Error) => setWrong(e.message)); };
  return (
    <>
      <Act {...ofKey} className="dt-pair-key" disabled={!rows} aria-label={`Model and effort: ${model} ${effort}`}><PairWords model={model} effort={effort} /></Act>
      {of && <div {...ofSlab} aria-label="Model and effort" className="slab dt-pairs"><PairGrid of={of} wrong={wrong} disabled={disabled} onChoose={choose} /></div>}
    </>
  );
}
