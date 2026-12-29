/** The four marks and the box under them: one place to say what one thinks of what stands on the screen. */
import { useEffect, useRef } from 'react';
import type { Media, State } from '../../../shared/types.ts';
import { GRADES, keepField } from '../../deck/Grades.tsx';
import { Icon } from '../../deck/icons.tsx';
import { box, useBox } from '../../deck/box.ts';
import { UndoLine } from '../../desk/judge/UndoLine.tsx';
import type { Index } from '../../film-index.ts';
import { isFrame } from '../../markup/sending.ts';
import { useDrawing } from '../../markup/useDrawing.ts';
import { PictureButton } from '../../pictures/PictureButton.tsx';
import { PictureRow } from '../../pictures/PictureRow.tsx';
import { clock } from '../../screen/clock.ts';
import type { Steering } from '../../steering.ts';
import { useStage } from './use.ts';
import { useSend } from './useSend.ts';

/** What was drawn and sent has its way back here, as every answer has. */
function DrawingSent({ steering }: { steering: Steering }) {
  useBox();
  const held = box.held();
  return held && isFrame(held) ? <div className="undo-line" role="status"><span><b>Sent with your drawing</b></span><button title="Take it back (Ctrl+Z)" onClick={() => void steering.undo()}>Undo</button></div> : null;
}

interface Props { film: State; index: Index; shot: string; media: Media; steering: Steering; phone: boolean; onSent: () => void }

export function Write({ film, index, shot, media, steering, phone, onSent }: Props) {
  const stage = useStage();
  const { words, setWords, pics, send, ready, shown, pick, putDown, takePen } = useSend({ film, index, shot, media, stage, steering, onSent });
  const field = useRef<HTMLTextAreaElement>(null);
  // A finger draws on the whole screen; the mouse on the picture itself.
  const large = useDrawing(media.path, stage.isFilm ? () => { stage.stop(); return stage.second; } : undefined);
  const pen = () => { if (phone) (large.unfinished?.open ?? large.begin)(); else if (stage.drawing) putDown(); else takePen(); };
  useEffect(() => {
    const mark = (e: KeyboardEvent) => {
      const grade = /^[1-4]$/.test(e.key) && GRADES[+e.key - 1][0];
      if (!grade || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || document.querySelector('.help, .opened, .keys')) return;
      e.preventDefault();
      pick(grade);
    };
    addEventListener('keydown', mark);
    return () => removeEventListener('keydown', mark);
  });
  return (
    <form className="sp-write" onSubmit={(e) => { e.preventDefault(); void send(); }} data-help="Say what this one is: a mark, words, or both. Then press Send.">
      <div className="sp-marks" role="radiogroup" aria-label="Your mark" onPointerDown={keepField}>
        {GRADES.map(([grade, name, icon]) => (
          <button key={grade} type="button" role="radio" className={`v-${grade}`} aria-checked={shown === grade} onClick={() => pick(grade)}><Icon name={icon} size={21} />{name}</button>
        ))}
      </div>
      <div className="sp-box" onPaste={pics.onPaste} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
        onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); void pics.add([...e.dataTransfer.files]); }}>
        <textarea ref={field} data-kept rows={2} value={words} placeholder="Say something about it" aria-label="Say something about it" onFocus={() => stage.hold()} onChange={(e) => setWords(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
        <PictureRow pics={pics} />
        <div className="sp-foot">
          {stage.held !== undefined && <button type="button" className="sp-at" title="About the whole clip instead" onPointerDown={keepField}
            onClick={() => { if (stage.drawing) putDown(); else stage.letGo(); field.current?.focus({ preventScroll: true }); stage.letGo(); }}>At {clock(stage.held)}<Icon name="no" size={14} /></button>}
          <button type="button" className="sp-pen" title="Draw on the picture" aria-label="Draw on the picture" aria-pressed={stage.drawing} onClick={pen}><Icon name="pen" size={20} /></button>
          <PictureButton pics={pics} />
          <button className="sp-send" disabled={!ready}>Send</button>
        </div>
      </div>
      <UndoLine index={index} steering={steering} stay />
      <DrawingSent steering={steering} />
    </form>
  );
}
