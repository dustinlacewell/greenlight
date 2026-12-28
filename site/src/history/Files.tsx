/** Pictures, films and sounds in a box each: a picture opens large, a film plays where it stands, one at a time. */
import { useState } from 'react';
import type { Shot } from '../../shared/effort.ts';
import { Plate } from '../lines/Plate.tsx';
import { soundName } from './words.ts';

/** `opens`: a film too opens over the page. */
export function Files({ files, width, name, opens }: { files: Shot[]; width: number; name?: string; opens?: boolean }) {
  const [playing, setPlaying] = useState<string>();
  if (!files.length) return null;
  return (
    <div className={`plates wide-${files.length === 1 ? 1 : 2}`}>
      {files.map((f) => <Plate key={f.path} shot={f} name={files.length === 1 && name ? name : f.kind === 'audio' ? soundName(f.path) : undefined} width={width} plays={playing === f.path} onPlay={opens ? undefined : () => setPlaying(f.path)} />)}
    </div>
  );
}
