/** A talk between the director and a maker. Opened, it stands at the hour asked for, word for word. */
import { useEffect, useRef } from 'react';
import type { StudioPageText } from '../../shared/types.ts';
import { talksAt } from '../desk/studio/address.ts';
import { Conversation } from '../desk/studio/Conversation.tsx';
import { Outcome } from '../desk/studio/Outcome.tsx';
import { useStudio } from '../desk/studio/useStudio.ts';
import { Link } from '../ui/Link.tsx';
import { Frame } from './Frame.tsx';
import { useHere } from './here.tsx';
import type { OpenedProps } from './Opened.tsx';
import { Small, type SmallProps } from './Small.tsx';
import { minuteOf, talkThing } from './thing.ts';
import { hours } from '../ui/format.ts';

/** `hour`: "14:05", where in the talk. */
export const Talk = ({ path, title, hour, ...rest }: SmallProps & { path: string; title: string; hour?: string }) => (
  <Small {...rest} thing={talkThing(path, hour)} icon="words" name={title} more={hour && <time>{hours(hour)}</time>} />
);

export function OpenedTalk({ of, at }: OpenedProps) {
  const { film } = useHere();
  const { data, failed } = useStudio<StudioPageText>(`/api/studio/page?path=${encodeURIComponent(of)}`, film);
  const words = useRef<HTMLDivElement>(null);
  const come = !!data;
  // Once, when the words have come: a talk that grows must not pull them back.
  useEffect(() => {
    const here = at === undefined ? undefined : data?.turns?.findIndex((t) => minuteOf(t.hour) === at);
    if (here !== undefined && here >= 0) words.current?.querySelector('.talk-turns')?.children[here]?.scrollIntoView({ block: 'start' });
  }, [come, at]);
  return (
    <Frame name={data?.title ?? 'A talk'} place={data?.talk?.place.title} acts={<Link className="button" to={talksAt(of)}>Open its page</Link>}>
      <div className="opened-read" ref={words}>
        {!data && <p className="nothing-yet">{failed ?? 'Reading…'}</p>}
        {data?.talk && <Outcome talk={data.talk} />}
        {data?.turns && <Conversation turns={data.turns} />}
      </div>
    </Frame>
  );
}
