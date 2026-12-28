/** What stands where a reading has not come, or could not. */
export const Waiting = ({ failed }: { failed?: string }) => <p className="nothing-yet">{failed ?? 'Reading…'}</p>;
