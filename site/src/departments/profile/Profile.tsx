/** The first page of a department: its head, and beneath it the feed of what it does, made of the parts of Home's. */
import { useMemo, type ReactNode } from 'react';
import type { Room } from '../../../server/departments/shapes.ts';
import { useFeedOf } from '../../history/useHistory.ts';
import { AtWork } from '../../home/AtWork.tsx';
import { FeedPage } from '../../home/FeedPage.tsx';
import type { FeedOf } from '../../home/whose.ts';
import { useEfforts } from '../../now/useEfforts.ts';
import { useHere } from '../../things/here.tsx';
import { threadsIn } from '../../threads/useThreads.ts';
import { useRoomy } from '../../ui/useNarrow.ts';
import { feedFrom } from '../address.ts';
import { Waits } from '../Waits.tsx';
import { Head } from './Head.tsx';
import { Loved } from './Loved.tsx';
import { onNow, workOf } from './of.ts';
import './profile.css';

/** `up` and `keeps`: on a phone, the way back and the way to all its parts. */
export function Profile({ room, from, up, keeps }: { room: Room; from?: string; up?: ReactNode; keeps?: ReactNode }) {
  const wide = useRoomy();
  // A new post shows at once, and not when the server is next asked.
  const feed = useFeedOf(room.id, threadsIn(useHere().film).length);
  const { efforts, lost } = useEfforts();
  const whose = useMemo((): FeedOf => {
    const own = new Set(feed.got?.posts);
    return { of: room.id, has: (t) => own.has(t.id), at: feedFrom(room.id), none: 'This department has made nothing yet.' };
  }, [room.id, feed.got]);
  // All of it stands at once, so that nothing moves when the rest arrives.
  if (!(feed.got || feed.lost) || !(efforts || lost)) return <div className="home one"><div className="hm-main">{up}<Waits asked={feed} /></div></div>;
  const work = workOf(efforts ?? [], room.id);
  return (
    <FeedPage whose={whose} from={from} lines={feed.got?.days} lost={feed.lost || lost} wide={wide}
      head={<>{up}<Head room={room} now={onNow(work, room.doing)} />{keeps}</>}
      working={<AtWork efforts={work} few={wide ? 5 : 2} tight={!wide} />} beside={<Loved shots={feed.got?.loved ?? []} />} />
  );
}
