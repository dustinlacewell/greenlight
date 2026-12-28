/** A frame of a film, or a picture, opened over the page to draw on. The page below stands still and is there again on the way back. */
import { useEffect, useState } from 'react';
import { frameOf, secondOf, stepped } from '../../shared/frame.ts';
import type { FilmInfo } from '../../shared/types.ts';
import { newId } from '../deck/box.ts';
import { useAsked } from '../deck/theatre.ts';
import { useFacts } from '../deck/useFacts.ts';
import { kindOfPath } from '../shot/kind.ts';
import { factsOf } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { back } from '../things/open.ts';
import type { OpenedProps } from '../things/Opened.tsx';
import { usePictures, type Pictures } from '../pictures/usePictures.ts';
import { usePhone, useSideways } from '../ui/useNarrow.ts';
import { draftAt, keepDraft, markKey, type Draft } from './drafts.ts';
import { MarkScreen, type Room } from './MarkScreen.tsx';
import { sendFrame } from './sending.ts';
import { useFrame } from './useFrame.ts';
import { usePicture } from './usePicture.ts';

export function OpenedFrame(props: OpenedProps) {
  return kindOfPath(props.of) === 'image' ? <OfPicture {...props} /> : <OfFilm {...props} />;
}

function useRoomKind(): Room {
  const sideways = useSideways();
  const phone = usePhone();
  return sideways ? 'wide' : phone ? 'tall' : 'desk';
}

/** What is drawn and typed here. It is kept on the device at every change. */
function useDraft(file: string, second: number | undefined): [Draft, (next: Partial<Draft>) => void, Pictures] {
  const [draft, setDraft] = useState<Draft>(() => draftAt(file, second)
    ?? { id: newId(), file, drawing: [], words: '', ...(second === undefined ? {} : { second }) });
  const pics = usePictures(markKey(draft.id));
  const change = (next: Partial<Draft>) => {
    const whole = { ...draft, ...next };
    setDraft(whole);
    keepDraft(whole);
  };
  useEffect(() => { if ((draft.pictures ?? []).join() !== pics.ids.join()) change({ pictures: pics.ids }); }, [pics.ids]);
  return [draft, change, pics];
}

function OfFilm({ of, at = 0 }: OpenedProps) {
  const { film, index, steering } = useHere();
  const { media, thing } = factsOf(of, film, index);
  const info = useFacts<FilmInfo>('film', of);
  const [draft, change, pics] = useDraft(of, at);
  // The film filled an upright phone, turned: the frame comes up the same way.
  const large = useAsked();
  const was = draft.second ?? at;
  const second = info ? secondOf(frameOf(was, info), info) : was;
  const frame = useFrame(of, media.mtime, second, info);
  return (
    <MarkScreen pics={pics} room={useRoomKind()} large={large} frame={frame} shape={info?.width ? info.height / info.width : 1 / 2.39}
      steps={{ second, onStep: (by) => { if (info) change({ second: stepped(second, by, info) }); } }} drawing={draft.drawing} words={draft.words}
      onDrawing={(drawing) => change({ drawing })} onWords={(words) => change({ words })}
      onSend={(words) => { sendFrame({ ...draft, second, words, pictures: pics.take() }, thing, info, steering); back(); }} onBack={back} />
  );
}

function OfPicture({ of }: OpenedProps) {
  const { film, index, steering } = useHere();
  const { media, thing } = factsOf(of, film, index);
  const [draft, change, pics] = useDraft(of, undefined);
  const room = useRoomKind();
  const [near, setNear] = useState(false);
  // At the desk the file itself is wanted at once; a phone has it when they go closer.
  const { frame, shape } = usePicture(of, media.mtime, near || room === 'desk');
  return (
    <MarkScreen pics={pics} room={room} frame={frame} shape={shape ?? draft.shape ?? 9 / 16} onNear={() => setNear(true)} drawing={draft.drawing} words={draft.words}
      onDrawing={(drawing) => change({ drawing, shape })} onWords={(words) => change({ words })}
      onSend={(words) => { sendFrame({ ...draft, words, pictures: pics.take() }, thing, undefined, steering); back(); }} onBack={back} />
  );
}
