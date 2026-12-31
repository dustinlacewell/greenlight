/** One stretch of a room, found by the key of its row (model/history/rooms.ts): what was said, and the words the row shows. */
import { DIR } from '../../shared/folders.ts';
import type { Part } from '../../shared/short.ts';
import { plainly } from '../model/chat.ts';
import { firstLine, roomKey, stretches } from '../model/history/rooms.ts';
import { isOwner } from '../model/short.ts';
import { roomsIn } from '../read/history-rooms.ts';
import { departmentsIn } from '../read/studio-facts.ts';

/** `shown` stands for the whole row: where they said what it shows, it is their words. */
export function roomStretch(root: string, key: string, name: string): { parts: Part[]; shown: string } | undefined {
  const place = /^room:([^@]+)@/.exec(key)?.[1];
  if (!place || place.split('/').some((p) => !/^[\w-][\w.-]*$/.test(p))) return undefined;
  const folder = `${DIR.areas}/${place}`;
  for (const room of roomsIn(root, [`${folder}/room`, folder], () => '')) {
    const said = stretches(room.said).find((s) => roomKey(room.path, s) === key);
    if (!said) continue;
    const { voices } = departmentsIn(root);
    const shown = plainly(firstLine(said, voices));
    const theirs = said.some((s) => isOwner(s.who, name) && plainly(s.text).includes(shown.replace(/ …$/, '')));
    return { parts: said.map((s) => ({ who: s.who, text: s.text })), shown: theirs ? name : shown };
  }
  return undefined;
}
