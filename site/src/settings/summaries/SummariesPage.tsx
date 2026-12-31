/** Which model writes the short lines, and what became of today's calls. */
import { useEffect, useState } from 'react';
import { MODELS, type ShortModel, type Summaries } from '../../../shared/short.ts';
import { Act } from '../../console/Act.tsx';
import type { IconName } from '../../deck/icons.tsx';
import { reach } from '../../reach.ts';
import { forgetLines } from '../../short/useShort.ts';
import { SettingsPage, type Telling } from '../SettingsPage.tsx';
import './summaries.css';

const CHOICES: Record<ShortModel, [name: string, sign: IconName]> = { haiku: ['Haiku', 'flow'], sonnet: ['Sonnet', 'words'], opus: ['Opus', 'arch'], off: ['Off', 'no'] };
const RESTS = { pace: 'Paused: tokens are over the pace.', day: 'Used up for today.', outside: 'Paused: an outside director is in use.' };

export const toldOf = ({ model, calls, most, rest }: Summaries): string =>
  (model === 'off' ? 'Long words are cut.' : [rest && RESTS[rest], `${calls} of ${most} calls today.`].filter(Boolean).join(' '));

async function answerOf(asked: Promise<Response>): Promise<Summaries> {
  const answer = await asked.catch(() => { throw new Error('Site offline'); });
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error((data as { error?: string }).error ?? `The site said ${answer.status}.`);
  return data as Summaries;
}

export function SummariesPage() {
  const [known, setKnown] = useState<Summaries>();
  const [wrong, setWrong] = useState<string>();
  useEffect(() => { answerOf(fetch('/api/short-setting')).then(setKnown, (e: Error) => setWrong(e.message)); }, []);
  const choose = (model: ShortModel) => {
    setWrong(undefined);
    answerOf(reach('short-setting', { model })).then((next) => { setKnown(next); forgetLines(); }, (e: Error) => setWrong(e.message));
  };
  const telling: Telling | undefined = wrong ? { words: wrong, wrong: true } : known && { words: toldOf(known) };
  return (
    <SettingsPage title="Summaries" telling={telling}>
      <div className="summaries" role="group" aria-labelledby="summaries-model">
        <p id="summaries-model">Model for short summaries</p>
        <div className="summaries-keys">
          {MODELS.map((m) => <Act key={m} sign={CHOICES[m][1]} filled={known?.model === m} on={known?.model === m} onClick={() => choose(m)}>{CHOICES[m][0]}</Act>)}
        </div>
      </div>
    </SettingsPage>
  );
}
