/** A question of ours with two answers. Ours is marked. */
import { useRef } from 'react';
import type {  } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { MarkPicture } from '../markup/MarkFrame.tsx';
import { useDrawnOn } from '../markup/withCard.ts';
import { Earlier } from '../things/Earlier.tsx';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import type { Card } from './cards.ts';
import { useUndoBar } from './undo.ts';
import { Film } from './Film.tsx';
import { keepField } from './Grades.tsx';
import { OwnWords } from './OwnWords.tsx';
import { useRoom } from './useRoom.ts';

interface Props {
  card: Extract<Card, { type: 'question' }>; onChoose: (choice: 1 | 2) => void; onWords: (words: string) => void;
}

export function QuestionCard({ card, onChoose, onWords }: Props) {
  const room = useRef<HTMLDivElement>(null);
  const size = useRoom(room);
  const media = card.media;
  const bar = useUndoBar();
  const drawn = useDrawnOn(media ? [media.path] : []) > 0;
  return (
    <>
      <div className="room asking" ref={room}>
        {media?.kind === 'video' && <Film media={media} room={size} wide={{}} />}
        {media?.kind === 'image' && (
          <button className="whole" style={{ maxHeight: size.height }} aria-label="Look closer" onClick={() => open(fileThing(media.path))}>
            <img src={thumbUrl(media.path, media.mtime, 780)} alt="" />
          </button>
        )}
        {media?.kind === 'image' && <MarkPicture file={media.path} />}
        <div className="name">
          {bar}
          <p className="kicker">We ask{card.scene ? ` · ${card.scene}` : ''}</p>
          <h1 className={card.title.length > 90 ? 'long' : ''}>{card.title}</h1>
          <Earlier thing={card.thing} />
        </div>
      </div>
      <div className="two" onPointerDown={keepField}>
        {card.answers.map((a, i) => (
          <button key={i} className={`btn${card.ours === i + 1 ? ' ours' : ''}`} onClick={() => onChoose((i + 1) as 1 | 2)}>
            <span>{a.text}</span>
            {a.more && <small>{a.more}</small>}
            {card.ours === i + 1 && <i>Our pick</i>}
          </button>
        ))}
      </div>
      <OwnWords card={card.key} drawn={drawn} onSend={onWords} />
    </>
  );
}
