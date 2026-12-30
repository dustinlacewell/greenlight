/** Over a field: the small picture and the name of what the words will go to, so that nothing is written to the wrong thing. */
import { AnswerTo } from '../threads/AnswerTo.tsx';
import { faceOf } from '../element/versions.ts';
import { frontOf } from '../film/front.ts';
import { calledOf } from './file-facts.ts';
import { useHere } from './here.tsx';

/** `called`: what the words are on, where it is neither the file nor the thing. */
export function WrittenTo({ thing, file, called }: { thing: string; file?: string; called?: string }) {
  const { film, index } = useHere();
  const shot = index.shot(thing);
  const element = index.element(thing);
  const picture = file ?? (shot ? frontOf(film, shot)?.path : element && faceOf(element, film.cut.stands)?.path);
  const place = thing === 'film' ? 'The whole film' : index.nameOf(thing);
  const name = called ?? (file ? calledOf(file, index) : place);
  return <AnswerTo lead={file && !called && thing !== 'film' && name !== place ? `You write about this, in ${place}` : 'You write about'} name={name} picture={picture} />;
}
