/**
 * What is pasted or dropped on the part of the page around a field goes in with its words: a picture as a picture, any
 * other file by its name. `alone`: it is the one field of its page, and what is put beside it is meant for it.
 */
import { useEffect, useRef } from 'react';
import { isPicture, namesAt, takenFrom } from './rules.ts';
import type { Pictures } from './usePictures.ts';

/** An event of React or of the window. */
type Pasted = { clipboardData: DataTransfer | null; preventDefault: () => void };
type Dragged = { dataTransfer: DataTransfer | null; preventDefault: () => void };

/** As if typed, so that the field's own page hears of it and Ctrl+Z takes it back. */
function typeInto(field: HTMLTextAreaElement | HTMLInputElement, names: string[]) {
  field.focus();
  document.execCommand('insertText', false, namesAt(field.value, field.selectionStart ?? field.value.length, names));
}

export function usePutIn(pics: Pictures, alone?: boolean) {
  const room = useRef<HTMLDivElement>(null);
  const put = (files: File[]) => {
    const pictures = files.filter(isPicture);
    const others = files.filter((f) => !isPicture(f)).map((f) => f.name);
    const field = room.current?.querySelector<HTMLTextAreaElement | HTMLInputElement>('textarea, input:not([type=file])');
    if (others.length && field) typeInto(field, others);
    if (pictures.length) void pics.add(pictures);
  };
  const onPaste = (e: Pasted) => {
    const files = [...(e.clipboardData?.files ?? [])];
    if (takenFrom({ text: e.clipboardData?.getData('text/plain') ?? '', files }) === 'words') return;
    e.preventDefault();
    put(files);
  };
  const onDragOver = (e: Dragged) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); };
  const onDrop = (e: Dragged) => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); put([...e.dataTransfer.files]); };
  const now = useRef({ onPaste, onDrop });
  now.current = { onPaste, onDrop };
  useEffect(() => {
    if (!alone) return;
    const paste = (e: ClipboardEvent) => { if (!(e.target as Element | null)?.closest?.('input, textarea, .pic-field, .goon')) now.current.onPaste(e); };
    // What another field took is done already. Without this the browser would leave the page and open the file.
    const drop = (e: DragEvent) => { if (!e.defaultPrevented) now.current.onDrop(e); };
    window.addEventListener('paste', paste);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('paste', paste); window.removeEventListener('dragover', onDragOver); window.removeEventListener('drop', drop); };
  }, [alone]);
  return { ref: room, onPaste, onDragOver, onDrop };
}
