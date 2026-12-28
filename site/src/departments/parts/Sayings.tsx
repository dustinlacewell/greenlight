/** What a department said to the others: the room, when and with whom, and its own words. Each of them leads to that message in History. */
import type { Saying } from '../../../server/departments/shapes.ts';
import { historyAt } from '../../history/address.ts';
import { hour, hours, when } from '../../ui/format.ts';
import { Go } from '../Go.tsx';
import { withWhom } from '../names.ts';

export function OneSaying({ says, most, hasDay }: { says: Saying; most?: number; /** where no day stands above it */ hasDay?: boolean }) {
  const last = hour(says.to);
  const time = hasDay ? when(says.to) : hour(says.from) === last ? last : `${hour(says.from)} to ${last}`;
  return (
    <article className="dp-saying">
      <header><h3>{says.room}</h3><small>{[time, withWhom(says.others)].filter(Boolean).join(', ')}</small></header>
      <ul>
        {says.said.slice(0, most).map((s) => (
          <li key={s.at}><Go to={historyAt({ day: says.day, row: says.row, message: s.at })}><time>{hour(s.ts)}</time><p>{hours(s.text)}</p></Go></li>
        ))}
      </ul>
    </article>
  );
}
