/** One account in the list: its name and state, its two limits, the one button, and the way to its own page. Each has its place in every state. */
import { useEffect, useRef } from 'react';
import type { Account, Waiting } from '../../../shared/accounts.ts';
import { Bar } from '../../console/Bar.tsx';
import { Act } from '../../console/Act.tsx';
import { tipOf } from '../../console/tip/tip.ts';
import { Icon } from '../../deck/icons.tsx';
import { DEED, deedOf, readingsOf, stateOf, type Deed } from './words.ts';

/** The key of a double click must not call off what its first click began, in ms. */
const TWICE = 700;

interface Props { account: Account; going?: Waiting; onUse: () => void; onCancel: () => void; /** which key it was opened from */ onOpen: (from: string) => void }

export function AccountRow({ account: a, going, onUse, onCancel, onOpen }: Props) {
  const deed = deedOf(a, going);
  const usedAt = useRef(0);
  const slot = useRef<HTMLDivElement>(null);
  const had = useRef(false);
  const flat = deed === 'in-use' || deed === 'moving';
  // The key that was pressed is gone when the switch is done: the keyboard stays in its place.
  useEffect(() => { if (flat && had.current && document.activeElement === document.body) slot.current?.focus(); had.current = !flat; }, [flat]);
  const DOES: Partial<Record<Deed, () => void>> = {
    use: () => { usedAt.current = performance.now(); onUse(); },
    cancel: () => { if (performance.now() - usedAt.current > TWICE) onCancel(); },
    'sign-in': () => onOpen(`key-${a.id}`),
  };
  return (
    <li className={`account is-${a.state}${a.inUse ? ' is-on' : ''}`}>
      <div className="account-name" data-tip={tipOf(a.name, a.folder || a.outside?.journal)}><b>{a.name}</b><span>{stateOf(a, going)}</span></div>
      <div className="account-limits">
        {readingsOf(a, Date.now()).map((r) => <p key={r.name} data-tip={r.tip} tabIndex={0}><b className={r.pace && `pace-${r.pace}`}>{r.name}</b><Bar used={r.used} label={`${r.name}, ${a.name}`} /></p>)}
      </div>
      <div className="account-use" ref={slot} tabIndex={-1}>
        {flat ? deed === 'in-use' && <p><Icon name="check" size={15} />{DEED[deed]}</p>
          : <Act filled data-from={`key-${a.id}`} disabled={deed === 'gone' || (deed === 'use' && going?.step === 'moving')} aria-label={`${DEED[deed]}: ${a.name}`} onClick={DOES[deed]}>{DEED[deed]}</Act>}
      </div>
      <Act sign="pen" signSize={16} title="Edit" className="account-open" data-from={`open-${a.id}`} aria-label={`Edit ${a.name}`} onClick={() => onOpen(`open-${a.id}`)} />
    </li>
  );
}
