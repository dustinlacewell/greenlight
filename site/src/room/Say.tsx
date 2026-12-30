/** The answers and the box under them: one place to say what one thinks of what stands on the screen. */
import { useRef, type ReactNode } from 'react';
import type { Media } from '../../shared/types.ts';
import { keepField } from '../deck/Grades.tsx';
import { Icon } from '../deck/icons.tsx';
import { useDrawing } from '../markup/useDrawing.ts';
import { PictureButton } from '../pictures/PictureButton.tsx';
import { PictureRow } from '../pictures/PictureRow.tsx';
import { usePutIn } from '../pictures/usePutIn.ts';
import type { Pictures } from '../pictures/usePictures.ts';
import { clock } from '../screen/clock.ts';
import { Marks, type Answer } from './Marks.tsx';
import { putAway, takeUp } from './pen.ts';
import { useStage } from './use.ts';

/** A finger draws on the whole screen; the mouse on the picture itself, where the stage has one to draw on. */
function Pen({ media, phone }: { media: Media; phone: boolean }) {
  const stage = useStage();
  const large = useDrawing(media.path, stage.isFilm ? () => { stage.stop(); return stage.second; } : undefined);
  const press = () => { if (phone || stage.pen === 'sheet') (large.unfinished?.open ?? large.begin)(); else if (stage.drawing) putAway(stage); else takeUp(stage); };
  return <button type="button" className="sp-pen" title="Draw on the picture (D)" aria-label="Draw on the picture" aria-pressed={stage.drawing} onClick={press}><Icon name="pen" size={20} /></button>;
}

interface Props {
  answers: Answer[];
  /** of the answers */
  label: string;
  picked?: string;
  onPick: (key: string) => void;
  words: string;
  onWords: (words: string) => void;
  hint?: string;
  pics: Pictures;
  ready: boolean;
  onSend: () => void;
  /** the words are about the second at which the film stands */
  timed?: boolean;
  /** what one can draw on */
  draws?: Media;
  /** the words are on a point of the picture, which this takes off again */
  onUnpoint?: () => void;
  phone: boolean;
  /** under the box: what was sent */
  children?: ReactNode;
}

export function Say({ answers, label, picked, onPick, words, onWords, hint = 'Say something about it', pics, ready, onSend, timed, draws, onUnpoint, phone, children }: Props) {
  const stage = useStage();
  const field = useRef<HTMLTextAreaElement>(null);
  const putIn = usePutIn(pics);
  return (
    <form className="sp-write" onSubmit={(e) => { e.preventDefault(); onSend(); }} data-help="A mark, words, or both">
      <Marks answers={answers} label={label} picked={picked} onPick={onPick} />
      <div className="sp-box" {...putIn}>
        <textarea ref={field} data-kept rows={2} value={words} placeholder={hint} aria-label={hint} onFocus={() => { if (timed) stage.hold(); }} onChange={(e) => onWords(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onSend(); } }} />
        <PictureRow pics={pics} />
        <div className="sp-foot">
          {timed && stage.held !== undefined && <button type="button" className="sp-at" title="About the whole clip instead" onPointerDown={keepField}
            onClick={() => { if (stage.drawing) putAway(stage); else stage.letGo(); field.current?.focus({ preventScroll: true }); stage.letGo(); }}>At {clock(stage.held)}<Icon name="no" size={14} /></button>}
          {onUnpoint && <button type="button" className="sp-at" title="About the whole picture instead" onPointerDown={keepField} onClick={onUnpoint}>On your point<Icon name="no" size={14} /></button>}
          {draws && draws.kind !== 'audio' && stage.pen !== 'none' && <Pen media={draws} phone={phone} />}
          <PictureButton pics={pics} />
          <button className="sp-send" disabled={!ready}>Send</button>
        </div>
      </div>
      {children}
    </form>
  );
}
