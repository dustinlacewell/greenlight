/** "Change the name or the line" of an element: the form of a shot without its length. */
import type { Element } from '../../shared/types.ts';
import { ShotForm } from '../shot/ShotForm.tsx';
import type { Steering } from '../steering.ts';

export function ChangeElement({ element, steering, onDone }: { element: Element; steering: Steering; onDone: () => void }) {
  return (
    <div className="change">
      <ShotForm title="Change this element" start={{ name: element.name, line: element.line }} action="Save" onCancel={onDone}
        onSave={async (words) => { if (await steering.apply({ op: 'setElement', id: element.id, ...words })) onDone(); }} />
    </div>
  );
}
