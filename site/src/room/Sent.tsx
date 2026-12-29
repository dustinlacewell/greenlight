/** Under the box: what was just sent, with its way back, and what has not reached the server yet. */
import type { ReactNode } from 'react';
import { box, useBox } from '../deck/box.ts';
import { isFrame } from '../markup/sending.ts';
import type { Steering } from '../steering.ts';
import { UndoLine, type Told } from './UndoLine.tsx';

const Line = ({ act, hint, onPress, children }: { act: string; hint: string; onPress: () => void; children: ReactNode }) => (
  <div className="undo-line" role="status"><span>{children}</span><button type="button" title={hint} onClick={onPress}>{act}</button></div>
);

/** What was drawn and sent has its way back here, as every answer has. */
function DrawingSent({ steering }: { steering: Steering }) {
  const held = box.held();
  return held && isFrame(held) ? <Line act="Undo" hint="Take it back (Ctrl+Z)" onPress={() => void steering.undo()}><b>Sent with your drawing</b></Line> : null;
}

export function Sent(told: Told) {
  useBox();
  return (
    <>
      <UndoLine {...told} />
      <DrawingSent steering={told.steering} />
      {box.failed() && box.queue().length > 0 && <Line act="Try again" hint="Send it again now" onPress={() => void box.flush()}><b>Not sent yet.</b> It is kept here</Line>}
    </>
  );
}
