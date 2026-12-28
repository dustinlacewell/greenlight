/** The lines over a frame, as they are burnt into the picture that is kept: the dark edges first, the bright lines over them. */
import { fineness, LOOK, type Line } from '../../shared/strokes.ts';

/** the frame's width, in the drawing's own measure */
const WIDE = 1000;

/** `fine`: on a picture, where a small line is a finer one. */
export function Strokes({ lines, shape, fine }: { lines: readonly Line[]; shape: number; fine?: boolean }) {
  const row = (line: Line) => line.map(([x, y]) => `${(x * WIDE).toFixed(1)},${(y * WIDE * shape).toFixed(1)}`);
  // A single touch is a dot: a line to its own place.
  const rows = lines.map(row).map((p) => (p.length === 1 ? [p[0], p[0]] : p).join(' '));
  const layer = (name: string, width: number) => (
    <g className={name}>
      {rows.map((points, i) => <polyline key={i} points={points} strokeWidth={width * WIDE * (fine ? fineness(lines[i], shape) : 1)} />)}
    </g>
  );
  return (
    <svg className="strokes" viewBox={`0 0 ${WIDE} ${WIDE * shape}`} preserveAspectRatio="none" aria-hidden="true">
      {layer('stroke-edge', LOOK.edgeWidth)}
      {layer('stroke-line', LOOK.width)}
    </svg>
  );
}
