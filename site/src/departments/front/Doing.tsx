/** What a department is on: in plain words first how it stands, then the thing. */
import type { Doing as Did } from '../../../server/departments/shapes.ts';
import { AliveDot } from '../../ui/AliveDot.tsx';
import { when } from '../../ui/format.ts';

export function Doing({ of }: { of?: Did }) {
  if (!of) return null;
  const how = of.kind === 'live' ? 'At work now' : of.kind === 'next' ? 'Next' : of.at ? `Last, ${when(of.at).replace('Yesterday', 'yesterday')}` : 'Last';
  return <span className="dp-doing"><small>{of.kind === 'live' && <AliveDot />}{how}</small>{of.says}</span>;
}
