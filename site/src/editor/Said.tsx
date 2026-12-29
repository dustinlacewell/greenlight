/** One plain line, when the film was changed elsewhere or a change could not be saved. What is not saved stays told. */
import { useEffect } from 'react';
import { useEditor } from './use.ts';

const READ_MS = 9000;

export function Said() {
  const editor = useEditor();
  const { said, stuck } = editor;
  useEffect(() => {
    if (!said || stuck) return;
    const t = setTimeout(() => editor.hush(), READ_MS);
    return () => clearTimeout(t);
  }, [editor, said, stuck]);
  return said ? <div className="toast" role="status" onClick={() => editor.hush()}>{said}</div> : null;
}
