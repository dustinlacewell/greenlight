/** "Not this one" and its undo, by the row's button or by ctrl+z. */
import { post } from '../api.ts';
import type { Steering } from '../steering.ts';

export async function takeBack(steering: Steering, page: string, dropped: boolean): Promise<void> {
  try {
    await post('reference', { page, dropped });
    steering.remember(() => post('reference', { page, dropped: !dropped }));
    steering.say(dropped ? 'Out. Nothing is deleted.' : 'It is in again.');
  } catch (e) {
    steering.say((e as Error).message);
  }
}
