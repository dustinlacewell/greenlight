/** The settings: the categories at the side, and the page of the chosen one, which has a head, a body that scrolls and a strip for what happens now (SettingsPage). */
import { Icon } from '../deck/icons.tsx';
import { Window } from '../window/Window.tsx';
import { closeSettings, showCategory, useSettings } from './address.ts';
import { CATEGORIES, categoryOf } from './categories.ts';
import './settings.css';

export function Settings() {
  const open = useSettings();
  if (open === undefined) return null;
  const { id, Page } = categoryOf(open);
  const side = (
    <ul>
      {CATEGORIES.map((c) => (
        <li key={c.id}><button type="button" aria-current={c.id === id ? 'page' : undefined} onClick={() => showCategory(c.id)}><Icon name={c.sign} size={16} />{c.name}</button></li>
      ))}
    </ul>
  );
  return <Window name="Settings" choices="Categories" side={side} onClose={closeSettings}><Page /></Window>;
}
