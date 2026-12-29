/** What the keys of Judge do (room/keys.ts), as it is told under "?". */
const TOLD = [['1 to 4', 'the answer'], ['Enter', 'send'], ['J  K', 'next, earlier'], ['↑ ↓', 'other options, or the one before and the next one'], ['Space', 'play'], ['← →', 'one second; of stills, the other options'],
  ['N', 'write'], ['D', 'draw'], ['Esc', 'let go of the second or the drawing'], ['H', 'love it, or not'], ['M', 'sound'], ['F', 'whole screen'], ['R', 'bring a picture'], ['Ctrl+Z', 'take back']];
const CHANGES = ['1 to 4', 'Enter', 'N', 'D', 'Esc', 'H', 'R', 'Ctrl+Z'];
/** `fixed`: where nothing may be changed. */
export const judgeKeysTold = (fixed: boolean): string[][] => TOLD.filter(([key]) => !fixed || !CHANGES.includes(key));
