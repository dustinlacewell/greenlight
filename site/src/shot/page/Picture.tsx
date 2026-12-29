/** The large picture: a film, a still, or YouTube's player for who looks from outside; and on it what one draws. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FilmInfo, Media } from '../../../shared/types.ts';
import { fileUrl, thumbUrl } from '../../api.ts';
import { useFacts } from '../../deck/useFacts.ts';
import { Heart } from '../../heart/Heart.tsx';
import { production } from '../../production.ts';
import { onSheets } from '../../screen/sheets.ts';
import { FullSign, Glass, SoundSign } from '../../screen/Glass.tsx';
import { useNarrow } from '../../ui/useNarrow.ts';
import { AwayFilm } from '../AwayFilm.tsx';
import { useShowing } from '../away.ts';
import { Ink } from './Ink.tsx';
import type { Thing } from './shelf.ts';
import { useStage } from './use.ts';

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

export function Picture({ thing }: { thing: Thing }) {
  const stage = useStage();
  const { media } = thing;
  const film = media.kind === 'video';
  const known = useFacts<FilmInfo>('film', film && !media.seconds ? media.path : undefined);
  useLayoutEffect(() => { if (known) stage.knows(known.seconds); }, [stage, known]);
  const how = useShowing()(media);
  const on = (
    <>
      <p className="ed-where"><b>{thing.title}</b></p>
      {!production.readonly && <Heart file={media.path} name={thing.title} main />}
      {film && <SoundSign quiet={stage.quiet} onPress={() => stage.mute()} />}
      <FullSign />
    </>
  );
  return (
    <section className="ed-view" aria-label="The picture" data-help="What you picked below, as large as it goes. Press it to play and to stop.">
      <Glass on={on} className={`${stage.drawing ? 'is-drawn' : ''}${how.how === 'file' ? '' : ' is-away'}`}>
        {media.kind === 'audio' ? <audio className="sp-sound" controls src={fileUrl(media.path, media.mtime)} /> : how.how !== 'file' ? <AwayFilm key={media.path} media={media} screen={how} onPlayback={stage.take} onChange={stage.changed} />
          : film ? <Film /> : <Still key={media.path} media={media} />}
        {stage.drawing && stage.media?.path === media.path && <Ink key={media.path} />}
      </Glass>
    </section>
  );
}
