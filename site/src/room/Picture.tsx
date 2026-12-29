/** The large picture: a film, a still, or YouTube's player for who looks from outside; and on it what one draws. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FilmInfo, Media } from '../../shared/types.ts';
import { fileUrl, thumbUrl } from '../api.ts';
import { useFacts } from '../deck/useFacts.ts';
import { Heart } from '../heart/Heart.tsx';
import { production } from '../production.ts';
import { onSheets } from '../screen/sheets.ts';
import { FullSign, Glass, SoundSign } from '../screen/Glass.tsx';
import { useNarrow } from '../ui/useNarrow.ts';
import { AwayFilm } from '../shot/AwayFilm.tsx';
import { useShowing } from '../shot/away.ts';
import { Ink } from './Ink.tsx';
import type { Lying } from './lying.ts';
import { useStage } from './use.ts';
import { FolderRound } from '../things/ToFolder.tsx';

const LARGE = 1280;

function Film() {
  const stage = useStage();
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => stage.screen.use(canvas.current!), [stage]);
  useEffect(() => onSheets(() => stage.screen.refresh()), [stage]);
  return (
    <>
      <canvas ref={canvas} width={1440} height={603} data-lamp onClick={() => stage.play()} />
      {stage.gone && <p className="ed-blank">This film is gone</p>}
    </>
  );
}

function Still({ media: { path, mtime } }: { media: Media }) {
  const narrow = useNarrow();
  const [gone, setGone] = useState(false);
  if (gone) return <p className="ed-blank">This picture is gone</p>;
  return <img className="sp-still" src={narrow ? thumbUrl(path, mtime, LARGE) : fileUrl(path, mtime)} alt="" onError={() => setGone(true)} />;
}

export function Picture({ thing: { media, title } }: { thing: Lying & { media: Media } }) {
  const stage = useStage();
  const film = media.kind === 'video';
  const known = useFacts<FilmInfo>('film', film && !media.seconds ? media.path : undefined);
  useLayoutEffect(() => { if (known) stage.knows(known.seconds); }, [stage, known]);
  const how = useShowing()(media);
  const on = (
    <>
      <p className="ed-where"><b>{title}</b></p>
      {!production.readonly && <Heart file={media.path} name={title} main />}
      <FolderRound file={media.path} />
      {film && <SoundSign quiet={stage.quiet} onPress={() => stage.mute()} />}
      <FullSign />
    </>
  );
  return (
    <section className="ed-view" aria-label="The picture" data-help="What you picked below, as large as it goes. Press it to play and to stop.">
      <Glass on={on} className={`${stage.drawing ? 'is-drawn' : ''}${how.how === 'file' ? '' : ' is-away'}`}>
        {media.kind === 'audio' ? <audio className="sp-sound" controls src={fileUrl(media.path, media.mtime)} /> : how.how !== 'file' ? <AwayFilm key={media.path} media={media} screen={how} onPlayback={stage.take} onChange={stage.changed} />
          : film ? <Film /> : <Still key={media.path} media={media} />}
        {/* its key is not that of the picture beside it: with one key for two, the old picture stays */}
        {stage.drawing && stage.media?.path === media.path && <Ink key={`ink:${media.path}`} />}
      </Glass>
    </section>
  );
}
