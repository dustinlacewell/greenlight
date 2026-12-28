/** The small form of a file: its still, its name, when they were shown it and what they said it is. */
import type { IconName } from '../deck/icons.tsx';
import { HeartRow } from '../heart/Heart.tsx';
import { when } from '../ui/format.ts';
import { Mark } from '../ui/Mark.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { factsOf, mediaOf, nameOfFile } from './file-facts.ts';
import { useHere } from './here.tsx';
import { Small, type SmallProps } from './Small.tsx';
import { fileThing } from './thing.ts';
import { useWaits } from './waits.ts';

/** `v`: when the file was written, where the film does not know it. `place`: it stands among others and names the shot or scene it belongs to. */
export type FileProps = SmallProps & { file: string; at?: number; v?: number; place?: boolean };

export function SmallFile({ file, at, v, place, icon, ...rest }: FileProps & { icon: IconName }) {
  const { film, index } = useHere();
  const waits = useWaits(file);
  const media = mediaOf(file, index, v);
  const shownAt = media.shownAt ?? index.talk('film').find((e) => e.kind === 'shown' && e.file === file)?.ts;
  const thing = place && factsOf(file, film, index).thing;
  const more = (
    <>
      {thing && thing !== 'film' && <span>{index.nameOf(thing)}</span>}
      {shownAt && <time>{when(shownAt)}</time>}
      {waits ? <em className="standing is-waits">waits for you</em> : media.grade && <Mark grade={media.grade} />}
    </>
  );
  const small = <Small {...rest} loves={media.kind === 'audio' ? undefined : file} thing={fileThing(file, { at, name: rest.as === 'line' ? undefined : rest.says })} icon={icon} name={nameOfFile(file, index)} more={more}
    picture={rest.as === 'line' ? undefined : <Thumb media={media} width={rest.as === 'row' ? 240 : 480} />} />;
  return rest.as !== 'line' && media.kind === 'audio' ? <HeartRow file={file}>{small}</HeartRow> : small;
}
