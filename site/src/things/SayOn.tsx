/**
 * "Say something" on a thing that has no field of its own in sight: a quiet button, and pressed, the field in its place.
 * The words go to `thing` as a note like any other; `called` names what they are on where that is not the thing itself.
 */
import { useState } from 'react';
import { kept } from '../deck/kept.ts';
import { picturesOf } from '../pictures/lists.ts';
import { production } from '../production.ts';
import { NoteField } from './NoteField.tsx';
import { sayingOn } from './saying-on.ts';

export function SayOn({ thing, called, file, files }: { thing: string; called?: string; file?: string; files?: string[] }) {
  const draft = called ? `${thing}|${called}` : undefined;
  // Words that were begun here stand open again.
  const name = `note:${draft ?? file ?? thing}`;
  const [open, setOpen] = useState(() => !!kept(name, '') || picturesOf(name).length > 0);
  if (production.readonly) return null;
  return (
    <div className="say-on">
      {open && <NoteField thing={thing} file={file} files={files} draft={draft} called={called} says={called ? (words) => sayingOn(called, words) : undefined} />}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Put it away' : 'Say something'}</button>
    </div>
  );
}
