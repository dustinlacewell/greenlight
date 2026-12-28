/** The large place for pictures on the page where they came to show some: take, choose or drop. */
import { useState } from 'react';
import { KINDS } from '../pictures/rules.ts';
import type { Pictures } from '../pictures/usePictures.ts';

export function PictureBox({ pics }: { pics: Pictures }) {
  const [over, setOver] = useState(false);
  return (
    <label className={`dropbox${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); void pics.add([...e.dataTransfer.files]); }}>
      {pics.any ? 'Add another picture' : 'Take or choose a picture'}
      <input type="file" multiple accept={KINDS.join(',')} onChange={(e) => { void pics.add([...(e.target.files ?? [])]); e.target.value = ''; }} />
    </label>
  );
}
