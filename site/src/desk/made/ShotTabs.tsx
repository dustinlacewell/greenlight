/** The two faces of a shot: the film itself, and how it was made. Each has its own address. */
import { Icon } from '../../deck/icons.tsx';
import { Link } from '../../ui/Link.tsx';
import { PlayTab } from '../play/PlayTab.tsx';
import { StrangerTab } from '../stranger/StrangerTab.tsx';
import { useStudio } from '../studio/useStudio.ts';
import '../../styles/desk-made.css';

/** A shot with nothing to tell has no tabs. */
export function ShotTabs({ id, made }: { id: string; made?: boolean }) {
  const { data } = useStudio<{ has: boolean }>(`/api/studio/made/${encodeURIComponent(id)}?has`);
  if (!made && !data?.has) return <span className="shot-tabs"><PlayTab id={id} /><StrangerTab id={id} /></span>;
  return (
    <span className="shot-tabs">
      <Link to={`/shot/${encodeURIComponent(id)}`} className={made ? '' : 'on'} aria-current={made ? undefined : 'page'}><Icon name="play" size={12} />Film</Link>
      <Link to={`/shot/${encodeURIComponent(id)}?made`} className={made ? 'on' : ''} aria-current={made ? 'page' : undefined}><Icon name="made" size={14} />Made how</Link>
      <PlayTab id={id} />
      <StrangerTab id={id} />
    </span>
  );
}
