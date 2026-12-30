/** A place on a phone: the name, the pace of the week's tokens, on Home the sign of the days, and the bell; its page; the places at the foot. */
import type { ReactNode } from 'react';
import { PaceLamps } from '../allowance/PaceLamps.tsx';
import { PaceSign } from '../allowance/PaceSign.tsx';
import { Tabs } from '../deck/Tabs.tsx';
import { Bell } from '../bell/Bell.tsx';
import { production } from '../production.ts';
import { Icon } from '../deck/icons.tsx';
import { DAYS } from '../history/address.ts';
import { Link } from '../ui/Link.tsx';
import { GearKey } from '../desk/GearKey.tsx';
import { OF_KEYS, type Place } from '../desk/places.ts';

export const PlacePhone = ({ on, days, children }: { on?: Place; days?: boolean; children: ReactNode }) => (
  <div className="app place-phone"><header className="place-top"><b>{production.name}</b>{OF_KEYS ? on !== 'director' && <PaceLamps /> : <PaceSign />}{days && <Link to={DAYS} className="bell" aria-label="The days"><Icon name="days" size={20} /></Link>}{OF_KEYS && <GearKey />}<Bell keys={OF_KEYS} /></header><main>{children}</main><Tabs on={on} /></div>
);
