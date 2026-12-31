/** At a player or a picture: the one button that shows its frame, or the picture, to draw on; beside it what is unfinished, or Undo; at the right end the way to its folder, and its heart. */
import { Icon } from '../deck/icons.tsx';
import { Heart } from '../heart/Heart.tsx';
import { ToFolder } from '../things/ToFolder.tsx';
import { length } from '../ui/format.ts';
import { useDrawing } from './useDrawing.ts';

interface Props { file: string; stop: () => number | undefined }

interface BarProps { file: string; drawing: ReturnType<typeof useDrawing>; says: string; title: string }

function Bar({ file, drawing: { begin, unfinished, undo }, says, title }: BarProps) {
  return (
    <div className="mk-bar">
      <button type="button" title={title} onClick={begin}><Icon name="pen" size={18} />{says}</button>
      {undo ? <p role="status">Sent.<button type="button" onClick={undo}>Undo</button></p>
        : unfinished && (
          <button type="button" className="mk-on" title="It is not sent yet. Go on with it." onClick={unfinished.open}>
            <span>Your drawing{unfinished.second !== undefined && ` at ${length(Math.floor(unfinished.second))}`}</span>
          </button>
        )}
      <ToFolder file={file} />
      <Heart file={file} main />
    </div>
  );
}

export function MarkFrame({ file, stop }: Props) {
  return <Bar file={file} drawing={useDrawing(file, stop)} says="Draw on this frame" title="Stop the film and draw on this frame" />;
}

/** The same under a picture. */
export function MarkPicture({ file }: { file: string }) {
  return <Bar file={file} drawing={useDrawing(file)} says="Draw on this picture" title="Mark a spot on this picture and write about it" />;
}
