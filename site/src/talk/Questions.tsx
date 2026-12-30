/** What the director may not do before they say yes: the plain sentence, under it what will be done exactly, and the answers. */
import { useEffect, useState } from 'react';
import type { Asked } from '../../shared/director.ts';
import { Act } from '../console/Act.tsx';

/** When one goes, the next moves under the finger: for a moment nothing can be pressed. */
const REST = 700;

/** Folded to its first line, which stands there as it is. One that has more says so. */
function Exactly({ detail }: { detail: string }) {
  const lines = detail.split('\n');
  return (
    <details className="dt-exactly">
      <summary><code>{lines[0]}</code>{lines.length > 1 && <small>{lines.length} lines</small>}</summary>
      <pre tabIndex={0}>{detail}</pre>
    </details>
  );
}

export function Questions({ asked, onAnswer }: { asked: Asked[]; onAnswer: (id: string, yes: boolean, forGood?: boolean) => Promise<void> }) {
  const [ready, setReady] = useState(false);
  const [wrong, setWrong] = useState('');
  const first = asked[0]?.id;
  useEffect(() => {
    setReady(false);
    const soon = setTimeout(() => setReady(true), REST);
    return () => clearTimeout(soon);
  }, [first]);
  if (!asked.length) return null;
  const { id, words, detail, forGood } = asked[0];
  const answer = async (yes: boolean, always?: boolean) => {
    setReady(false);
    setWrong('');
    try { await onAnswer(id, yes, always); } catch (e) { setWrong((e as Error).message); setReady(true); }
  };
  return (
    <section className="dt-asked" aria-label="The director asks" data-help="The director may not do this before you say yes. Press the line under the question to see all of what will be done.">
      <h2>{words}{asked.length > 1 && <small>1 of {asked.length}</small>}</h2>
      {detail && <Exactly key={id} detail={detail} />}
      {wrong && <p className="dt-asked-wrong" role="alert">{wrong}</p>}
      <div className="dt-asked-foot">
        {forGood && <Act filled className="dt-for-good" disabled={!ready} onClick={() => void answer(true, true)}>Yes, and don't ask again for {forGood}</Act>}
        <Act filled disabled={!ready} onClick={() => void answer(false)}>No</Act>
        <Act filled="strong" className="dt-says-yes" disabled={!ready} onClick={() => void answer(true)}>Yes</Act>
      </div>
    </section>
  );
}
