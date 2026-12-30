/**
 * The settings window, over whatever page is open. Its regions: at the top its name and Close; at the side the
 * categories (on a phone a line under the top); the rest is the page of the chosen category, which has a head, a body
 * that scrolls and a strip for what happens now (SettingsPage).
 */
import { useLayoutEffect, useRef } from 'react';
import { Act } from '../console/Act.tsx';
import { Icon } from '../deck/icons.tsx';
import { closeSettings, showCategory, useSettings } from './address.ts';
import { CATEGORIES, categoryOf } from './categories.ts';
import './settings.css';

export function Settings() {
  const open = useSettings();
  return open === undefined ? null : <Window category={open} />;
}

function Window({ category }: { category: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const { id, Page } = categoryOf(category);
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    // The window has the focus and none of its keys: Enter pressed twice must not switch anything.
    dialog.focus({ preventScroll: true });
    // Closed before it goes, it gives the focus back to where it was.
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={box} className="settings" aria-label="Settings" tabIndex={-1} data-hold
      onCancel={(e) => { e.preventDefault(); closeSettings(); }}
      onPointerDown={(e) => { if (e.target === box.current) closeSettings(); }}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closeSettings(); } }}>
      <div className="settings-in">
        <header className="settings-top"><h2>Settings</h2><Act sign="no" title="Close (Esc)" aria-label="Close" onClick={closeSettings} /></header>
        <nav className="settings-side" aria-label="Categories">
          <ul>
            {CATEGORIES.map((c) => (
              <li key={c.id}><button type="button" aria-current={c.id === id ? 'page' : undefined} onClick={() => showCategory(c.id)}><Icon name={c.sign} size={16} />{c.name}</button></li>
            ))}
          </ul>
        </nav>
        <Page />
      </div>
    </dialog>
  );
}
