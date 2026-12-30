/** A key that opens a slab: press it once more, press beside it or Esc, and it is shut. The slab stands at the key (slab.ts). */
import { useRef, useState } from 'react';
import { standAt } from './slab.ts';

/** `wide`, `high`: the measure of the slab, in px */
export function useSlab(wide: number, high: number) {
  const [open, setOpen] = useState(false);
  const [key, slab] = [useRef<HTMLButtonElement>(null), useRef<HTMLDivElement>(null)];
  const press = () => { if (open) return slab.current!.hidePopover(); standAt(slab.current!, key.current!, high, wide); slab.current!.showPopover(); };
  return {
    open,
    shut: () => slab.current?.hidePopover(),
    ofKey: { ref: key, on: open, dark: true, 'aria-pressed': undefined, 'aria-haspopup': 'dialog', 'aria-expanded': open, onClick: press } as const,
    ofSlab: { ref: slab, popover: 'auto', role: 'dialog', onToggle: (e: { newState: string }) => setOpen(e.newState === 'open') } as const,
  };
}
