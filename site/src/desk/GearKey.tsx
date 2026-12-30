/** The key that opens the settings: over the bell in the menu of the desk, beside it in the head of a phone. */
import { Key } from '../console/Key.tsx';
import { HAS_SETTINGS, openSettings } from '../settings/address.ts';

export const GearKey = () => <Key sign="gear" signSize={17} title="Settings" aria-label="Settings" aria-haspopup="dialog" disabled={!HAS_SETTINGS} onClick={() => openSettings()} />;
