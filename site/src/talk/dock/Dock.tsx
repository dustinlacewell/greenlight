/**
 * The dock under the talk: one housing, and all that belongs to writing lies in it. Every control has one place in it and
 * never leaves it; what has nothing to say is dark. First the quiet line, flat: with what the director works, how much is
 * left (talk, five hours, week), to the newest, who is at work, stop. Under it the well to write in, and Send in it.
 */
import type { ReactNode } from 'react';
import { Act } from '../../console/Act.tsx';
import '../../styles/dock.css';

interface Props { pair: ReactNode; gauges: ReactNode; work: ReactNode; /** the newest is out of sight */ away: boolean; onNewest: () => void; /** the director works, and can be stopped */ stops: boolean; stopping: boolean; onStop: () => void; writing: ReactNode }
export const Dock = ({ pair, gauges, work, away, onNewest, stops, stopping, onStop, writing }: Props) => (
  <div className="dt-dock"><div className="body dt-housing">
    <div className="dt-dock-row">
      {pair}
      <div className="dt-gauges">{gauges}</div>
      <Act data-hold sign="down" className="dt-newest" title="To the newest message" disabled={!away} onClick={onNewest} />
      {work}
      <Act danger sign="stop" signSize={13} className="dt-stop" title="Stop the director. Its makers go on" busy={stopping} disabled={!stops || stopping} onClick={onStop} />
    </div>
    {writing}
  </div></div>
);
