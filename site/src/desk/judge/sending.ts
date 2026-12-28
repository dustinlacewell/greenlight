/** An answer given at the desk goes the phone's way: held while Undo stands, then sent until the server has it. */
import type { Reply } from '../../../shared/types.ts';
import { answered, box, newId, sendCard } from '../../deck/box.ts';
import { giveBack } from '../../markup/withCard.ts';
import type { Steering } from '../../steering.ts';

/** A reply without what every reply has. */
export type Said = Reply extends infer R ? R extends Reply ? Omit<R, 'id' | 'at'> : never : never;

/** `back`: what puts the words and the pick back into the bar. */
export function sendAnswer(said: Said, steering: Steering, back: () => void = () => {}): void {
  const reply = { id: newId(), at: Date.now(), ...said } as Reply;
  sendCard(reply);
  steering.remember(async () => {
    if (box.held()?.id !== reply.id) throw new Error('That one is written. Mark it again to change it.');
    giveBack(box.undo());
    answered.delete(reply.card);
    back();
  });
}
