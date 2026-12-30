/** The small keys on a picture or film of the talk: its folder on this computer, the large view, the heart. */
import type { CSSProperties } from 'react';
import { Key } from '../../console/Key.tsx';
import { press, useHeart } from '../../heart/store.ts';
import { production } from '../../production.ts';
import { useFolder } from '../../things/ToFolder.tsx';

interface Props { file: string; name: string; /** a film has no other way to the large view than this key */ onLarge?: () => void }

export function OverKeys({ file, name, onLarge }: Props) {
  const folder = useFolder(file);
  return (
    <span className="over-keys">
      {folder.there && <Key sign="folder" signSize={15} title={folder.lost ? 'It could not be shown' : folder.name} aria-label={`${folder.name}: ${name}`} onClick={folder.show} />}
      {onLarge && <Key sign="large" signSize={14} title="Open it large" aria-label={`Open ${name} large`} onClick={onLarge} />}
      <HeartOf file={file} name={name} />
    </span>
  );
}
export function HeartOf({ file, name }: { file: string; name: string }) {
  const on = useHeart(file);
  if (production.readonly) return null;
  return <Key sign="heart" signSize={15} on={on} dark className="sign-lit" style={{ '--lamp': 'var(--v-loved)' } as CSSProperties} title={on ? 'You love this. Press to take the heart back.' : 'I love this'} aria-label={`I love this: ${name}`} onClick={() => press(file)} />;
}
