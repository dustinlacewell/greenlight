/**
 * What gives a field its pictures. It stands around the field: paste and drop put a picture in, the quiet button at the
 * end of the field opens the photos, and the row of what goes with the words stands above it.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { PictureButton } from './PictureButton.tsx';
import { PictureRow } from './PictureRow.tsx';
import type { Pictures } from './usePictures.ts';

interface Props { pics: Pictures; children: ReactNode; className?: string; /** it is the one field of its page: a paste beside it is meant for it */ alone?: boolean; /** its buttons are keys of the console */ keys?: boolean }

const carriesFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files');

export function PictureField({ pics, children, className = '', alone, keys }: Props) {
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
  return (
    <div className={`pic-field ${className}`} onPaste={pics.onPaste} onDragOver={(e) => { if (carriesFiles(e)) e.preventDefault(); }}
      onDrop={(e) => { if (!carriesFiles(e)) return; e.preventDefault(); void pics.add([...e.dataTransfer.files]); }}>
      <PictureRow pics={pics} keys={keys} />
      <div className="pic-line">{children}<PictureButton pics={pics} keys={keys} /></div>
    </div>
  );
}
