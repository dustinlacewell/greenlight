/** The patron's own words as they typed them, with what they quote set apart. */
import { Linked } from '../ui/Linked.tsx';
import { typedOf } from './typed.ts';

export const Typed = ({ text }: { text: string }) => (
  <>{typedOf(text).map((t, i) => (t.quoted ? <blockquote key={i} className="dt-quoted dt-cited">{t.text}</blockquote> : <p key={i} className="typed"><Linked text={t.text} /></p>))}</>
);
