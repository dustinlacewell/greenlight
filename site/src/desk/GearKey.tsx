/** The key that opens the settings: over the bell in the menu of the desk, beside it in the head of a phone. */
import { Act } from '../console/Act.tsx';
import { HAS_SETTINGS, openSettings } from '../settings/address.ts';

export const GearKey = () => <Act sign="gear" signSize={17} title="Settings" aria-haspopup="dialog" disabled={!HAS_SETTINGS} onClick={() => openSettings()} />;
