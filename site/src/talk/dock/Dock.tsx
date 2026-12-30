/**
 * The dock under the talk. Every control has one place in it and never leaves it; what has nothing to say is dark.
 * First row: with what the director works and how much is left (model, talk, five hours, week); then what they do with the
 * talk (to the newest, who is at work, stop). Second row: the slot to write in, and beside it point, picture and Send.
 */
import type { ReactNode } from 'react';
import { Key } from '../../console/Key.tsx';
import '../../styles/dock.css';

interface Props { pair: ReactNode; gauges: ReactNode; work: ReactNode; /** the newest is out of sight */ away: boolean; onNewest: () => void; /** the director works, and can be stopped */ stops: boolean; stopping: boolean; onStop: () => void; writing: ReactNode }
export const Dock = ({ pair, gauges, work, away, onNewest, stops, stopping, onStop, writing }: Props) => (
  <div className="dt-dock">
    <div className="dt-dock-row">
      {pair}
      <div className="dt-gauges">{gauges}</div>
      <Key data-hold sign="down" signSize={14} className="dt-newest" title="To the newest message" aria-label="To the newest message" disabled={!away} onClick={onNewest} />
      {work}
      <Key kind="danger" className="dt-stop" title="Stop what the director does. Its makers go on." busy={stopping} disabled={!stops || stopping} onClick={onStop}>Stop</Key>
    </div>
    {writing}
  </div>
);
