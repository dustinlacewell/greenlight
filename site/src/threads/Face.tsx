import { letters } from './names.ts';

/** The circle beside a name. */
export const Face = ({ who }: { who: string }) => <span className={`th-face${who === 'patron' ? ' you' : who === 'director' ? ' dir' : ''}`} aria-hidden="true">{letters(who)}</span>;
