/** The small signs on a picture or film of the talk: its folder on this computer, the large view, the heart. */
import { Act } from '../../console/Act.tsx';
import { press, useHeart } from '../../heart/store.ts';
import { production } from '../../production.ts';
import { useFolder } from '../../things/ToFolder.tsx';

interface Props { file: string; name: string; /** a film has no other way to the large view than this */ onLarge?: () => void }

export function OverFilm({ file, name, onLarge }: Props) {
  const folder = useFolder(file);
  return (
    <span className="over-film">
      {folder.there && <Act sign="folder" signSize={18} title={folder.lost ? 'Could not open the folder' : folder.name} aria-label={`${folder.name}: ${name}`} onClick={folder.show} />}
      {onLarge && <Act sign="large" signSize={17} title="Open large" aria-label={`Open ${name} large`} onClick={onLarge} />}
      <HeartOf file={file} name={name} />
    </span>
  );
}
export function HeartOf({ file, name }: { file: string; name: string }) {
  const on = useHeart(file);
  if (production.readonly) return null;
  return <Act sign="heart" signSize={18} on={on} className="is-loved" title={on ? 'Loved' : 'Love'} aria-label={`I love this: ${name}`} onClick={() => press(file)} />;
}
