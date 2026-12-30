/** A sound in the talk: its keys, and at the end its heart. */
import { useState } from 'react';
import type { Shown } from '../../../shared/embeds.ts';
import { fileUrl } from '../../api.ts';
import { Deck } from '../../console/film/Deck.tsx';
import { quietOthers } from '../../shot/Playing.tsx';
import { nameOfFile } from '../../things/file-facts.ts';
import { useHere } from '../../things/here.tsx';
import { HeartOf } from './OverKeys.tsx';

export function Sound({ one: { file, at, caption }, onGone }: { one: Shown; onGone: () => void }) {
  const [sound, setSound] = useState<HTMLAudioElement | null>(null);
  // It stays the same while it stands: a sound never begins again by itself.
  const [src] = useState(() => `${fileUrl(file)}${at ? `#t=${at}` : ''}`);
  const name = caption ?? nameOfFile(file, useHere().index);
  return (
    <div className="dt-mosaic-sound">
      <p>{name}</p>
      <audio ref={setSound} preload="metadata" src={src} onPlay={(e) => quietOthers(e.currentTarget)} onError={onGone} />
      <Deck of={sound} /><HeartOf file={file} name={name} />
    </div>
  );
}
