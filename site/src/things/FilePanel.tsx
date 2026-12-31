/**
 * Beside a file that is opened large, the talk of a shot's page: by whom it is, the marks and the box, what was said of
 * it, and folded at the foot what the crew said around it, with the other versions.
 */
import { useMemo, useState, type ReactNode } from 'react';
import type { MadeCell } from '../../server/model/made-types.ts';
import type { Around } from '../../shared/history.ts';
import type { Media } from '../../shared/types.ts';
import { subjectOfFile } from '../desk/judge/subject.ts';
import type { Mark } from '../film/view.ts';
import { FileTalk } from '../history/around/FileTalk.tsx';
import { production } from '../production.ts';
import { postsOf, saidOfFile } from '../room/spoken.ts';
import { StageContext } from '../room/use.ts';
import { Write } from '../room/Write.tsx';
import { useShowing } from '../shot/away.ts';
import type { Playback } from '../shot/playback.ts';
import { drawsUnder } from '../shot/showing.ts';
import { threadsIn } from '../threads/useThreads.ts';
import { Folded } from '../ui/Folded.tsx';
import { countOf } from '../ui/format.ts';
import { usePhone } from '../ui/useNarrow.ts';
import { AnyFile } from './AnyFile.tsx';
import { middle } from './cell.ts';
import type { FileFacts } from './file-facts.ts';
import { FileHead } from './FileHead.tsx';
import { FileStage } from './file-stage.ts';
import { useHere } from './here.tsx';
import { Remarks } from './Remarks.tsx';
import '../styles/opened-talk.css';

interface Props {
  facts: FileFacts;
  around?: Around;
  lost?: boolean;
  lead?: ReactNode;
  playback?: Playback;
  /** the point they chose on the picture */
  mark?: Mark;
  onUnmark?: () => void;
  cell?: MadeCell;
}

export function FilePanel({ facts, around, lost, lead, playback, mark, onUnmark, cell }: Props) {
  const { film, index } = useHere();
  const { media, said, versions } = facts;
  const posts = useMemo(() => saidOfFile(postsOf(threadsIn(film)), media.path, new Set(said)), [film, media.path, said]);
  return (
    <div className="opened-side sp-talk cutroom">
      <FileHead of={around} made={media.mtime} lead={lead} />
      {!production.readonly && <FileBox facts={facts} playback={playback} mark={mark} onUnmark={onUnmark} cell={cell} />}
      <div className="sp-feed">
        <Remarks threads={posts} here={media.path} onSecond={playback?.seek} empty="Nothing said yet." />
        <AroundFold file={media.path} around={around} lost={lost} versions={versions} />
      </div>
    </div>
  );
}

/** The box of a shot's page, for this file. On one still of a sheet the words go to its place on the sheet. */
function FileBox({ facts: { media, thing }, playback, mark, onUnmark, cell }: Pick<Props, 'facts' | 'playback' | 'mark' | 'onUnmark' | 'cell'>) {
  const { film, index, steering } = useHere();
  const phone = usePhone();
  // Of one still of a sheet there is no button under it, and nothing to draw on.
  const under = !cell && drawsUnder(media.kind, useShowing()(media));
  const box = `note:${media.path}`;
  const [stage] = useState(() => new FileStage(media, box, media.kind !== 'audio' && !cell));
  stage.player = playback;
  const chosen = mark?.x === undefined ? undefined : { x: mark.x, y: mark.y! };
  const within = cell && middle(media.path, cell);
  const point = chosen ?? (within && { x: within.x!, y: within.y! });
  return (
    <StageContext.Provider value={stage}>
      <Write film={film} index={index} box={box} subject={{ ...subjectOfFile(media.path, index), media, thing }} steering={steering} phone={phone}
        onSent={() => onUnmark?.()} stay penUnder={under} point={point} onUnpoint={chosen && onUnmark} />
    </StageContext.Provider>
  );
}

/** Closed at first, and there only where something lies in it. */
function AroundFold({ file, around, lost, versions }: { file: string; around?: Around; lost?: boolean; versions: Media[] }) {
  const talked = !!around && (around.messages.length > 0 || !!around.talk || !!around.learned?.length);
  if (!talked && !versions.length) return null;
  const others = versions.length > 0 && (
    <section>
      {talked && <h3 className="tk-title">Other versions</h3>}
      <ul className="thing-rows">{versions.map((m) => <li key={m.path}><AnyFile file={m.path} as="row" swaps /></li>)}</ul>
    </section>
  );
  return (
    <div className="sp-behind">
      <Folded title={talked ? 'What the crew said' : 'Other versions'} note={talked && versions.length ? countOf(versions.length, 'other version') : undefined}>
        {talked ? <FileTalk key={file} file={file} around={around} lost={lost} below={others} /> : others}
      </Folded>
    </div>
  );
}
