/** The one editor of the page, made when the Film page is first opened; it keeps where one was while one looks elsewhere. */
import { useSyncExternalStore } from 'react';
import { Editor } from './editor.ts';

let one: Editor | undefined;
export const theEditor = (): Editor => (one ??= new Editor());

/** Drawn anew when the film, the line or what is chosen changed; with 'run' also at each frame that plays. */
export function useEditor(channel: 'film' | 'run' = 'film'): Editor {
  const editor = theEditor();
  useSyncExternalStore((f) => editor.on(channel, f), () => editor.version(channel), () => 0);
  return editor;
}
