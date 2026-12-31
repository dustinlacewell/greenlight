/** What a department says to the others, read from the rooms on the disk. */
import { roomOf } from '../model/history/rooms.ts';
import { sayingsOf } from '../model/history/sayings.ts';
import { plainPlace } from '../model/studio-words.ts';
import { roomsIn } from '../read/history-rooms.ts';
import { looked } from '../read/looked.ts';
import { departmentsIn } from '../read/studio-facts.ts';
import { type Dept } from './house.ts';
import type { Saying } from './shapes.ts';

export async function saysIn(root: string, d: Dept): Promise<Saying[]> {
  const { folders, holds } = await looked(root);
  const rooms = roomsIn(root, folders.filter((f) => holds(f, 'talk.md')), (path) => plainPlace(roomOf(path)));
  return sayingsOf(rooms, d.id, departmentsIn(root));
}
