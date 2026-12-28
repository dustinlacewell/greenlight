/** An idea that waits for a yes: its words above the thumb, its scene's picture dimmed. */
import type { Green } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { Earlier } from '../things/Earlier.tsx';
import { GREEN_WORDS } from '../ui/green.ts';
import type { Card } from './cards.ts';
import { useUndoBar } from './undo.ts';
import { keepField } from './Grades.tsx';
import { OwnWords } from './OwnWords.tsx';
import { Icon, type IconName } from './icons.tsx';

const LIGHTS: [Green, IconName][] = [['yes', 'check'], ['later', 'today'], ['no', 'no']];

interface Props { card: Extract<Card, { type: 'idea' }>; onLight: (value: Green) => void; onWords: (words: string) => void }

export function IdeaCard({ card, onLight, onWords }: Props) {
  const bar = useUndoBar();
  return (
    <>
      <div className="room idea">
        {card.media ? <img className="dimmed" src={thumbUrl(card.media.path, card.media.mtime, 780)} alt="" /> : null}
        <div className="name">
          {bar}
          <p className="kicker">An idea, not made yet{card.scene ? ` · ${card.scene}` : ''}</p>
          <h1>{card.title}</h1>
          <p className="words">{card.text}</p>
          <Earlier thing={card.thing} />
        </div>
      </div>
      <div className="answers three" onPointerDown={keepField}>
        {LIGHTS.map(([value, icon]) => (
          <button key={value} className="btn" onClick={() => onLight(value)}><Icon name={icon} size={26} /><span>{GREEN_WORDS[value]}</span></button>
        ))}
      </div>
      <OwnWords card={card.key} onSend={onWords} />
    </>
  );
}
