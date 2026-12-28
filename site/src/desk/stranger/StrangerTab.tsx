/** The way to "A stranger's thoughts", from the desk and from the phone. It is there only where somebody watched. */
import { Icon } from '../../deck/icons.tsx';
import { useRoute } from '../../route.ts';
import { Link } from '../../ui/Link.tsx';
import { useStudio } from '../studio/useStudio.ts';
import '../../styles/stranger.css';

export const strangerUrl = (id: string) => `/api/studio/stranger/${encodeURIComponent(id)}`;
const NAME = "A stranger's thoughts";
/** In the head of a shot, beside the way there and its buttons. */
const SHORT = 'A stranger';

const useOffered = (id: string) => !!useStudio<{ has: boolean }>(`${strangerUrl(id)}?has`).data?.has;
/** The film on screen goes along: its own thoughts are shown where it has some. */
const to = (id: string, film?: string | null) => `/shot/${encodeURIComponent(id)}?stranger${film ? `=${encodeURIComponent(film)}` : ''}`;

export function StrangerTab({ id, on }: { id: string; on?: boolean }) {
  const offered = useOffered(id);
  const film = useRoute().query.get('v');
  if (!on && !offered) return null;
  return <Link to={to(id, film)} className={`st-tab${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} title={on ? undefined : NAME}><Icon name="words" size={13} />{on ? NAME : SHORT}</Link>;
}

/** On a phone's page of a shot: one line across. */
export const StrangerLine = ({ id, film }: { id: string; film?: string }) => (
  useOffered(id) ? <Link to={to(id, film)} className="play-line"><Icon name="words" size={16} />{NAME}</Link> : null
);
