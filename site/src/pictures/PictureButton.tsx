/**
 * The quiet button beside Send. It opens the photos of the phone or the files of the computer. With a finger, where the
 * browser lets a page read the clipboard, it asks first: from the photos, or what they copied.
 */
import { useRef } from 'react';
import { Act } from '../console/Act.tsx';
import { Icon } from '../deck/icons.tsx';
import { KINDS } from './rules.ts';
import type { Pictures } from './usePictures.ts';

const mayPaste = () => !!navigator.clipboard?.read && matchMedia('(pointer: coarse)').matches;

async function fromClipboard(): Promise<File[]> {
  const items = await navigator.clipboard.read();
  const found = items.flatMap((i) => { const type = i.types.find((t) => t.startsWith('image/')); return type ? [{ i, type }] : []; });
  return Promise.all(found.map(async ({ i, type }) => new File([await i.getType(type)], 'copied', { type })));
}

/** `keys`: it lies flat on a body of the console */
export function PictureButton({ pics, keys }: { pics: Pictures; keys?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const choose = () => input.current?.click();
  const press = () => {
    if (!mayPaste() || !menu.current?.showPopover) return choose();
    const at = button.current!.getBoundingClientRect();
    const below = at.top < 130;
    Object.assign(menu.current.style, { right: `${Math.max(8, Math.min(innerWidth - at.right, innerWidth - 208))}px`,
      top: below ? `${at.bottom + 6}px` : 'auto', bottom: below ? 'auto' : `${innerHeight - at.top + 6}px` });
    menu.current.togglePopover();
  };
  const paste = async () => {
    menu.current?.hidePopover();
    try {
      const files = await fromClipboard();
      if (files.length) await pics.add(files);
      else pics.say('There is no picture among what you copied.');
    } catch { pics.say('The browser did not let us see what you copied.'); }
  };
  const told = { ref: button, 'aria-label': 'Add a picture', title: 'Add a picture. Or copy one and press Ctrl+V.', onPointerDown: (e: React.PointerEvent) => e.preventDefault(), onClick: press };
  return (
    <>
      {keys ? <Act {...told} sign="picture" signSize={18} /> : <button {...told} type="button" className="pic-add"><Icon name="picture" size={22} /></button>}
      <input ref={input} type="file" hidden multiple accept={KINDS.join(',')} aria-hidden="true"
        onChange={(e) => { void pics.add([...(e.target.files ?? [])]); e.target.value = ''; }} />
      <div ref={menu} popover="auto" className="pic-menu">
        <button type="button" onClick={() => { menu.current?.hidePopover(); choose(); }}>From your photos</button>
        <button type="button" onClick={() => void paste()}>Paste a picture</button>
      </div>
    </>
  );
}
