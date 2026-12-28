/** What a tap on the page of a shot does: the answer goes the way of Judge. */
import { useState } from 'react';
import { joinWords } from '../../../shared/drawn.ts';
import type { Grade, Media, Reply, State } from '../../../shared/types.ts';
import { answered, box, newId, UNDO_MS, useBox } from '../../deck/box.ts';
import { keep, kept } from '../../deck/kept.ts';
import { asideKey, type Given } from '../../deck/Words.tsx';
import { giveMark, takeMark, wornBy } from '../../deck/worn.ts';
import { GRADES } from '../../deck/Grades.tsx';
import { frameUrl } from '../../deck/Moments.tsx';
import { giveBack, takeWith } from '../../markup/withCard.ts';
import { givePictures } from '../../pictures/lists.ts';
import { GREEN_WORDS } from '../../ui/green.ts';
import { base } from '../../ui/format.ts';

type Tap = { reply: Record<string, unknown> & { kind: Reply['kind'] }; given: Omit<Given, 'id' | 'name'> };

/** The same way as on Judge: the answer is on the phone at the tap, words may follow, Undo takes it back. */
export function useAnswering(film: State, shot: { id: string; name: string }, place: string) {
  useBox();
  const [given, setGiven] = useState<Given & { card: string; file?: string }>();
  const [last, setLast] = useState<{ id: string; card: string; file?: string; said: string }>();

  function tap(card: string, file: string | undefined, { reply, given: shown }: Tap) {
    const id = newId();
    // A drawing on the picture goes with its mark; the words typed beside it stand in the field that comes now.
    const { words, drawn, pictures } = takeWith(reply.kind === 'verdict' ? file : undefined, '');
    givePictures(asideKey(shot.name), pictures);
    if (words) keep(asideKey(shot.name), joinWords(words, kept(asideKey(shot.name), '')));
    box.hold({ id, at: Date.now(), card, title: shot.name, words: '', drawn, ...reply } as Reply);
    if (film.waiting.some((w) => card.startsWith(`showing:${w.file}:`))) answered.add(card);
    setGiven({ ...shown, id, name: shot.name, card, file });
    setLast({ id, card, file, said: shown.chip });
  }
  return {
    given,
    /** what Undo would take back, while it still can */
    undoable: !given && last && box.held()?.id === last.id ? last : undefined,
    /** Once the film's words say it too, theirs stand: it may be judged again elsewhere. */
    grade: wornBy,
    judge(media: Media, grade: Grade) {
      const [, label, icon] = GRADES.find((g) => g[0] === grade)!;
      const waits = film.waiting.find((w) => w.type === 'showing' && w.file === media.path);
      giveMark(media.path, shot.id, grade);
      const kind = media.kind === 'video' ? 'film' : media.kind === 'audio' ? 'sound' : 'picture';
      tap(waits ? `showing:${waits.file}:${waits.ts}` : `shot:${media.path}`, media.path, {
        reply: { kind: 'verdict', file: media.path, grade, place, thing: shot.id, title: `${shot.name}: ${base(media.path)}` },
        given: { chip: label, icon, grade, picture: media.kind === 'video' ? frameUrl(media, 1) : undefined, hint: 'Say it or type it.',
          about: { kind, good: grade === 'loved' || grade === 'liked', film: kind === 'film' ? media.path : undefined } },
      });
    },
    light(value: 'yes' | 'later' | 'no') {
      tap(`idea:${shot.id}`, undefined, { reply: { kind: 'green', shot: shot.id, value },
        given: { chip: GREEN_WORDS[value], icon: value === 'yes' ? 'check' : value === 'no' ? 'no' : 'today', hint: 'Say it or type it.' } });
    },
    /** Words and nothing picked, on what waits here: a full answer, with Undo, and no screen after it. */
    words(typed: string, media: Media | undefined, second?: number, own?: string[]) {
      const waits = media && film.waiting.find((w) => w.type === 'showing' && w.file === media.path);
      const card = waits ? `showing:${waits.file}:${waits.ts}` : `idea:${shot.id}`;
      const id = newId();
      const { words: said, drawn, pictures } = takeWith(waits?.file, typed, own);
      const about = waits ? { kind: 'verdict' as const, file: waits.file!, place, thing: shot.id, title: `${shot.name}: ${base(waits.file!)}`, second }
        : { kind: 'green' as const, shot: shot.id };
      box.hold({ id, at: Date.now(), card, title: shot.name, words: said, pictures, drawn, ...about });
      answered.add(card);
      setLast({ id, card, file: media?.path, said: said || !pictures ? 'Sent in your words' : 'Sent with your picture' });
      setTimeout(() => box.release(id), UNDO_MS);
    },
    /** the ready reasons leave; the answer stays, with what was typed */
    close: () => setGiven(undefined),
    done(words: string, pictures?: string[]) {
      const g = given!;
      box.done(g.id, shot.name, words, pictures);
      setGiven(undefined);
    },
    undo() {
      const was = box.undo();
      if (was) {
        giveBack(was);
        answered.delete(was.card);
        if (was.kind === 'verdict') takeMark(was.file);
      }
      setGiven(undefined);
      setLast(undefined);
      return was;
    },
  };
}
