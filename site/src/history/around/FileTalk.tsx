/** The conversation around one file, beside it: what speaks of it, or the whole talk opened where it was brought. */
import { useState, type ReactNode } from 'react';
import type { Around } from '../../../shared/history.ts';
import { Talk, type Look } from '../Talk.tsx';
import type { Between } from './interleave.ts';
import { Learned } from './Learned.tsx';
import { WholeTalk } from './WholeTalk.tsx';
import '../../styles/history.css';
import '../../styles/around.css';

type Tab = 'about' | 'whole';
/** Who walks on through a talk by its pictures stays in the tab they read it in. */
let chosen: Tab = 'about';
const walking = () => ((history.state as { opened?: number } | null)?.opened ?? 0) > 1;

interface Props {
  file: string;
  around?: Around;
  lost?: boolean;
  /** what the patron said of it, and that it went to them */
  yours?: Between<ReactNode>[];
  lead?: ReactNode;
  below?: ReactNode;
}

function Told({ around, yours, look, tab }: { around: Around; yours: Between<ReactNode>[]; look: Look; tab: Tab }) {
  const { from, messages, talk } = around;
  if (tab === 'whole' && talk) return <WholeTalk start={talk} message={talk.message} yours={yours} look={look} />;
  if (from === 'about') return <Talk messages={messages} message={Math.max(0, messages.findIndex((m) => m.why === 'brought'))} between={yours} dated look={look} />;
  if (from === 'order') {
    return (
      <>
        <h3 className="tk-title">{around.ordered ? 'The order it was made under' : 'A talk that speaks of it'}</h3>
        <Talk messages={messages} message={around.at} order between={yours} look={look} />
      </>
    );
  }
  if (from === 'room' && talk) {
    return (
      <>
        {yours.length > 0 && <Talk messages={[]} between={yours} look={look} />}
        <h3 className="tk-title">Said in the room while this was made</h3>
        <WholeTalk start={talk} yours={[]} look={look} />
      </>
    );
  }
  return yours.length ? <Talk messages={[]} between={yours} look={look} /> : <p className="hy-none">Nothing was said about this.</p>;
}

export function FileTalk({ file, around, lost, yours = [], lead, below }: Props) {
  const [tab, setTab] = useState<Tab>(() => (walking() ? chosen : 'about'));
  const tabs = around?.from === 'about' && !!around.talk;
  // A try that was thrown out is no result; its own words lead there.
  const learned = !lead && (!tabs || tab === 'about') ? around?.learned : undefined;
  const look: Look = { opens: true, width: 640, here: file, stays: !!learned };
  const choose = (next: Tab) => { chosen = next; setTab(next); };
  return (
    <div className="tk">
      {tabs && (
        <div className="tk-tabs" role="tablist">
          {([['about', 'About this'], ['whole', 'Whole talk']] as const).map(([id, name]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => choose(id)}>{name}</button>
          ))}
        </div>
      )}
      <div className="tk-scroll" key={tabs ? tab : 'one'}>
        {lead}
        {learned && <Learned by={learned} />}
        {around ? <Told around={around} yours={yours} look={look} tab={tabs ? tab : 'about'} /> : <p className="hy-none">{lost ? 'The talk can’t be read just now.' : 'Reading…'}</p>}
        {(!tabs || tab === 'about') && below}
      </div>
    </div>
  );
}
