/** A picture that is pasted or dropped on what stands around a field goes in with its words. `alone`: it is the one field of its page, and a paste beside it is meant for it. */
import { useEffect, useRef } from 'react';
import type { Pictures } from './usePictures.ts';

const carriesFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files');

export function usePutIn(pics: Pictures, alone?: boolean) {
  const now = useRef(pics);
  now.current = pics;
  useEffect(() => {
    if (!alone) return;
    const paste = (e: ClipboardEvent) => {
      if (!(e.target as Element | null)?.closest?.('input, textarea, .pic-field, .goon')) now.current.onPaste(e);
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [alone]);
  return {
    onPaste: pics.onPaste,
    onDragOver: (e: React.DragEvent) => { if (carriesFiles(e)) e.preventDefault(); },
    onDrop: (e: React.DragEvent) => { if (!carriesFiles(e)) return; e.preventDefault(); void pics.add([...e.dataTransfer.files]); },
  };
}
