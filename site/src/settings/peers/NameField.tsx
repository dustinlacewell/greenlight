/** The name by which the other one will know us. */
import { MOST_NAME, peerNameOf } from '../../../../core/formats/peers.ts';

export const isUsable = (name: string): boolean => !!peerNameOf(name);
export function NameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  return (
    <div className="account-field"><label htmlFor="peer-as">Your name</label>
      <div className="settings-well settings-field"><input id="peer-as" value={value} maxLength={MOST_NAME} placeholder="How they will see you" autoComplete="off" onChange={(e) => onChange(e.target.value)} /></div></div>
  );
}
