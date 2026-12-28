/** The way to "Play how it was made", from the desk and from the phone. It is there only where there are drafts enough. */
import { Icon } from '../../deck/icons.tsx';
import { Link } from '../../ui/Link.tsx';
import { useStudio } from '../studio/useStudio.ts';

export const playUrl = (id: string) => `/api/studio/play/${encodeURIComponent(id)}`;
const NAME = 'Play how it was made';

const useOffered = (id: string) => !!useStudio<{ has: boolean }>(`${playUrl(id)}?has`).data?.has;

export function PlayTab({ id, on }: { id: string; on?: boolean }) {
  const offered = useOffered(id);
  if (!on && !offered) return null;
  return <Link to={`/shot/${encodeURIComponent(id)}?play`} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}><Icon name="play" size={12} />{NAME}</Link>;
}

/** On a phone's page of a shot: one line across. */
export const PlayLine = ({ id }: { id: string }) => (
  useOffered(id) ? <Link to={`/shot/${encodeURIComponent(id)}?play`} className="play-line"><Icon name="play" size={16} />{NAME}</Link> : null
);
