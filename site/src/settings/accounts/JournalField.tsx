/** The file in which the program of a director from outside writes down what it does. */
interface Props { value: string; onChange: (value: string) => void }

export const JournalField = ({ value, onChange }: Props) => (
  <div className="account-field"><label htmlFor="account-journal">Journal</label>
    <div className="settings-well settings-field"><input id="account-journal" value={value} placeholder="Path to its log. Without it, no commands show" autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(e) => onChange(e.target.value)} /></div></div>
);
