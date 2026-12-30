/** A switch for yes or no: a knob that slides in its slot; the slit beside it is lit on the side of yes. */
import type { ComponentProps, ReactNode } from 'react';
import { Lens } from './Cap.tsx';

export function YesNo({ children, checked, ...rest }: Omit<ComponentProps<'input'>, 'type'> & { children: ReactNode }) {
  return (
    <label className="yes-no">
      <input type="checkbox" role="switch" checked={checked} {...rest} />
      <span className="yes-no-slot"><Lens lit={checked} /><i className="knob in-light"><i className="knob-film" /></i></span>
      <span>{children}</span>
    </label>
  );
}
