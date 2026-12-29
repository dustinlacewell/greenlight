/** A file of the film as a card, with its heart: a press opens it over the page. A film's length is asked for when the card comes near the screen. */
import { useState, type ReactNode } from 'react';
import type { FilmInfo } from '../../shared/types.ts';
import { useFacts } from '../deck/useFacts.ts';
import { HeartOver } from '../heart/Heart.tsx';
import { Card } from '../screen/Card.tsx';
import { InSight } from '../ui/InSight.tsx';
import { mediaOf } from './file-facts.ts';
import { useHere } from './here.tsx';
import { open } from './open.ts';
import { fileThing } from './thing.ts';

interface Props { file: string; mtime?: number; name: string; /** what it belongs to, told by the pointer */ of?: string; /** beside its name */ mark?: ReactNode; /** below it */ children?: ReactNode }

export function FileCard({ file, mtime, name, of, mark, children }: Props) {
  const known = mediaOf(file, useHere().index, mtime);
  const [near, setNear] = useState(false);
  const asked = useFacts<FilmInfo>('film', near && known.kind === 'video' && !known.seconds ? file : undefined)?.seconds;
  const media = { ...known, seconds: known.seconds ?? asked };
  return (
    <InSight className="on-card" onSight={() => setNear(true)}>
      <Card media={media} name={name} title={of ? `${of}: ${name}` : name} mark={mark} onOpen={(second) => open(fileThing(file, { name, ...(second ? { at: second } : {}) }))} />
      <HeartOver file={file} name={name} />
      {children}
    </InSight>
  );
}
