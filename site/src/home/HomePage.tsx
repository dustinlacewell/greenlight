/** Home: the feed of everything. On a narrower desk and on a phone the days are a page of their own, on a phone behind the sign at the top. */
import { DAYS } from '../history/address.ts';
import { useDays } from '../history/useHistory.ts';
import { useEfforts } from '../now/useEfforts.ts';
import type { Route } from '../route.ts';
import { Link } from '../ui/Link.tsx';
import { usePhone, useWide } from '../ui/useNarrow.ts';
import { AtWork } from './AtWork.tsx';
import { dayAsked } from './address.ts';
import { FeedPage } from './FeedPage.tsx';
import { HOME_FEED } from './whose.ts';

export function HomePage({ route }: { route: Route }) {
  const { got, lost } = useDays();
  const efforts = useEfforts();
  const phone = usePhone();
  const wide = useWide() && !phone;
  return (
    <FeedPage whose={HOME_FEED} from={dayAsked(route)} lines={got?.days} lost={lost || efforts.lost} wide={wide}
      working={efforts.efforts && <AtWork efforts={efforts.efforts} few={wide ? 5 : 2} tight={!wide} />}
      between={!phone && <Link className="hm-all" to={DAYS}>All days</Link>} />
  );
}
