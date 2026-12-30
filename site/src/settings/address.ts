/** The settings window in the address: `?settings=accounts` (window/address.ts). */
import { production } from '../production.ts';
import { windowNamed } from '../window/address.ts';

/** The settings change what runs on this computer: a site for reading only has none. */
export const HAS_SETTINGS = !production.readonly;
const { put, read, open, show, close, use } = windowNamed('settings');
export { put as withSettings, read as settingsIn, show as showCategory, close as closeSettings };
export const openSettings = (category = 'accounts'): void => open(category);
export const useSettings = (): string | undefined => { const shows = use(); return HAS_SETTINGS ? shows : undefined; };
