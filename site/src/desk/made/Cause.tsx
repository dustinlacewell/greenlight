/** What started it: their picture and their words. */
import type { MadeCause } from '../../../server/model/made-types.ts';
import { hours } from '../../ui/format.ts';
import type { OpenSource } from './openSource.ts';
import { Pic } from './Pic.tsx';

export function Cause({ cause, onOpen }: { cause?: MadeCause; onOpen: OpenSource }) {
  if (!cause) return <section className="made-cause" />;
  const { pic, talk, words } = cause;
  return (
    <section className="made-cause">
      {pic && <button className="made-shot" title="Look at it" onClick={() => onOpen({ file: pic })}><Pic pic={pic} wide={780} /></button>}
      <button className="made-quote" title={talk ? `${words}\n\nRead the talk` : words} disabled={!talk}
        onClick={() => talk && onOpen({ talk: talk.path, hour: talk.hour })}>“{words}”</button>
    </section>
  );
}

export const Head = ({ hour, name, under, title }: { hour?: string; name?: string; under?: string; title?: string }) => (
  <p className="made-head" title={title}>
    <span>{hour && <time>{hours(hour)}</time>}{name && <b>{name}</b>}</span>
    {under && <q>{under}</q>}
  </p>
);
