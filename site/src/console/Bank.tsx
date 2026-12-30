/** Keys that belong together stand in one tray, a hair apart. `Choice` is a bank in which one stays down: tabs, verdicts. */
import type { CSSProperties, ReactNode } from 'react';
import type { IconName } from '../deck/icons.tsx';
import { Key } from './Key.tsx';

export const Bank = ({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) => (
  <div className={`bank ${className}`} role="group" aria-label={label}>{children}</div>
);

/** `lamp`: the colour of its lamp, a name of the table of colours */
export interface Option<T extends string> { is: T; words?: string; sign?: IconName; lamp?: string; title?: string }
interface ChoiceProps<T extends string> { of: readonly Option<T>[]; chosen?: T; onChoose: (is: T) => void; label: string; disabled?: boolean; className?: string }

export function Choice<T extends string>({ of, chosen, onChoose, label, disabled, className }: ChoiceProps<T>) {
  return (
    <Bank label={label} className={className}>
      {of.map((o) => (
        <Key key={o.is} on={o.is === chosen} sign={o.sign} title={o.title} disabled={disabled} aria-label={o.words ? undefined : o.title}
          style={o.lamp ? { '--lamp': `var(${o.lamp})` } as CSSProperties : undefined} onClick={() => onChoose(o.is)}>{o.words}</Key>
      ))}
    </Bank>
  );
}
