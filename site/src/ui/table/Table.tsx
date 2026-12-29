/** The table under every page: one matte black, lit by the picture that lies on it. The light goes with that picture and changes with it. */
import { useEffect, useRef } from 'react';
import '../../styles/table.css';
import { lightRoom } from './light.ts';

export function Table() {
  const spill = useRef<HTMLDivElement>(null);
  useEffect(() => lightRoom(spill.current!), []);
  return <div className="table" aria-hidden="true"><div className="spill" ref={spill}><canvas width={32} height={14} /><canvas width={32} height={14} /></div></div>;
}
