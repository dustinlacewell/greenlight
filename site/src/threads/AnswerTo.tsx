/** What the words in a field will stand under: its small picture and its name. It stands over every field that writes to a thing. */
import type { ReactNode } from 'react';
import { Thumb } from '../ui/Thumb.tsx';

interface Props {
  /** "Reply to The director", "Write about" */
  lead: string;
  name: ReactNode;
  picture?: string;
  /** puts the answer away */
  onClose?: () => void;
}

export const AnswerTo = ({ lead, name, picture, onClose }: Props) => (
  <div className="th-to">
    {picture && <Thumb path={picture} width={240} />}
    <p><small>{lead}</small><b>{name}</b></p>
    {onClose && <button type="button" aria-label="Don't reply" title="Don't reply" onClick={onClose}>×</button>}
  </div>
);
