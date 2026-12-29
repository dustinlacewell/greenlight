/** The large screen where nothing can be seen: the words of an idea or a question, or that nothing waits. */
import { Glass } from '../../screen/Glass.tsx';

const LONG = 160;

export const Words = ({ children }: { children: string }) => (
  <section className="ed-view" aria-label="On the screen"><Glass on={null}><p className={`jd-words${children.length > LONG ? ' long' : ''}`}><span>{children}</span></p></Glass></section>
);
