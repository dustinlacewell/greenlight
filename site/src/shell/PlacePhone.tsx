/** A place on a phone: the name and the bell, its page, and the places at the foot. */
import type { ReactNode } from 'react';
import { Tabs } from '../deck/Tabs.tsx';
import { Bell } from '../bell/Bell.tsx';
import { production } from '../production.ts';
import type { Place } from '../desk/places.ts';

export const PlacePhone = ({ on, children }: { on?: Place; children: ReactNode }) => (
  <div className="app place-phone"><header className="place-top"><b>{production.name}</b><Bell /></header><main>{children}</main><Tabs on={on} /></div>
);
