/** What the keys of a shot's page do (room/keys.ts), as it is told under "?". */
const TOLD = [['Space', 'play'], ['← →', 'one second'], ['↑ ↓', 'the one before, the next one'], ['1 to 4', 'the mark'], ['N', 'write'], ['D', 'draw'], ['Enter', 'send'], ['Esc', 'let go of the second or the drawing'], ['H', 'love it, or not'],
  ['M', 'sound'], ['F', 'whole screen'], ['J  K', 'next shot, earlier shot'], ['R', 'bring a picture'], ['Ctrl+Z', 'take back']];
const CHANGES = ['1 to 4', 'N', 'D', 'Enter', 'Esc', 'H', 'R', 'Ctrl+Z'];
/** `fixed`: where nothing may be changed. */
export const shotKeysTold = (fixed: boolean): string[][] => TOLD.filter(([key]) => !fixed || !CHANGES.includes(key));
