/** A film, a picture or a sound that was shown: the thing, its name, and four answers under the thumb. */
import { useRef } from 'react';
import type { FilmInfo, Grade } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { MarkPicture } from '../markup/MarkFrame.tsx';
import { useDrawnOn } from '../markup/withCard.ts';
import { Earlier } from '../things/Earlier.tsx';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import { plain } from '../ui/words.ts';
import type { Card } from './cards.ts';
import { inLine } from './cards.ts';
import { Grades } from './Grades.tsx';
import { Icon } from './icons.tsx';
import { Film } from './Film.tsx';
import { Name } from './Name.tsx';
import { OwnWords } from './OwnWords.tsx';
import { Sound } from './Sound.tsx';
import { useFacts } from './useFacts.ts';
import { useRoom } from './useRoom.ts';

type Judged = Extract<Card, { type: 'film' | 'picture' | 'sound' }>;
interface Props { card: Judged; onGrade: (grade: Grade) => void; onWords: (words: string) => void }

function lineOf(card: Judged, info?: FilmInfo): string {
  const where = card.scene ? ` for ${inLine(card.scene)}` : '';
  if (card.type === 'sound') return `A sound${where}.`;
  if (card.type === 'picture') return `A picture${where}.`;
  if (!info?.seconds) return `A film${where}.`;
  return `A film, ${Math.round(info.seconds)} seconds, ${info.sound ? 'with sound' : 'no sound'}.`;
}

export function JudgeCard({ card, onGrade, onWords }: Props) {
  const room = useRef<HTMLDivElement>(null);
  const size = useRoom(room);
  const drawn = useDrawnOn([card.media.path]) > 0;
  const info = useFacts<FilmInfo>('film', card.type === 'film' ? card.media.path : undefined);
  return (
    <>
      <div className="room" ref={room}>
        {card.type === 'film' && <Film media={card.media} room={size} wide={{ onGrade }} />}
        {card.type === 'picture' && (
          <div className="stage-mid" style={{ height: size.height || undefined }}>
            <button className="whole" onClick={() => open(fileThing(card.media.path))} aria-label="Look closer">
              <img src={thumbUrl(card.media.path, card.media.mtime, 780)} alt={card.title} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
              <span className="zoom"><Icon name="zoom" /></span>
            </button>
          </div>
        )}
        {card.type === 'picture' && <MarkPicture file={card.media.path} />}
        {card.type === 'sound' && <Sound media={card.media} height={size.height} />}
        <Name title={card.title} line={lineOf(card, info)} words={plain(card.note)}><Earlier thing={card.thing} /></Name>
      </div>
      <Grades onGrade={onGrade} />
      <OwnWords card={card.key} drawn={drawn} onSend={onWords} />
    </>
  );
}
