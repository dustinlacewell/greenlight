/**
 * The page of a category: its head with one action at the right; its body; the strip at its foot, always as high, where stands
 * what happens now. So nothing that comes or goes moves a control.
 */
import type { ReactNode } from 'react';
import { Act } from '../console/Act.tsx';

export interface Telling { words: string; /** it went wrong */ wrong?: boolean }
export interface Back { words: string; onBack: () => void }
interface Props { title: string; /** it stands behind another page: the way there */ back?: Back; side?: ReactNode; telling?: Telling; /** the one key of the whole page, at the end of the strip */ end?: ReactNode; children: ReactNode }

export function SettingsPage({ title, back, side, telling, end, children }: Props) {
  return (
    <section className="settings-page" aria-label={title}>
      <header className={back ? 'has-back' : undefined}>{back && <Act sign="back" signSize={19} title={back.words} aria-label={`Back to ${back.words}`} onClick={back.onBack} />}<h3>{title}</h3>{side}</header>
      <div className="settings-body roll">{children}</div>
      <footer><p role="status" className={telling?.wrong ? 'is-wrong' : undefined}>{telling?.words}</p>{end}</footer>
    </section>
  );
}
