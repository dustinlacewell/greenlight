/** A place on a phone: its page, and the places at the foot. */
import type { ReactNode } from 'react';
import { Tabs } from '../deck/Tabs.tsx';
import type { Place } from '../desk/places.ts';

export const PlacePhone = ({ on, children }: { on: Place; children: ReactNode }) => (
  <div className="app place-phone"><main>{children}</main><Tabs on={on} /></div>
);
