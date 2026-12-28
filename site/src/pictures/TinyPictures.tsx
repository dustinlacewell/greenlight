/** The pictures they sent, in a line that is one button already: seen, and opened with what the line opens. */
import { Thumb } from '../ui/Thumb.tsx';

export function TinyPictures({ of }: { of?: string[] }) {
  if (!of?.length) return null;
  return <b className="pics-tiny">{of.map((p) => <Thumb key={p} path={p} width={360} />)}</b>;
}
