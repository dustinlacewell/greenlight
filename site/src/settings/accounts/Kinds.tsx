/** What is added: a folder of Claude Code, or a director from outside. */
import { Act } from '../../console/Act.tsx';

export function Kinds({ outside, onChoose }: { outside: boolean; onChoose: (outside: boolean) => void }) {
  return (
    <div className="account-field" role="group" aria-label="Kind"><span>Kind</span>
      <div className="account-kinds">
        <Act filled={!outside} on={!outside} onClick={() => onChoose(false)}>Claude Code</Act>
        <Act filled={outside} on={outside} onClick={() => onChoose(true)}>Outside director</Act>
      </div></div>
  );
}
