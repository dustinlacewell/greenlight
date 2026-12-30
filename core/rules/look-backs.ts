/** When a look-back is enough (docs/formats/look-backs.md). Pure. */
import { isEmptyForm, learned, nothingNew, nothingWon, won } from '../formats/lookbacks.ts';

/** `fresh`: written for this piece. `changed`: how many of the pages it names are truly different. `kept`: how many of the things it won truly stand where it says. */
export interface Seen { fresh: boolean; changed: number; kept: number }

/** Why a job with this look-back may not be handed in yet. */
export function lacks(text: string, { fresh, changed, kept }: Seen): string[] {
  if (isEmptyForm(text)) return ['the look-back is still the empty form'];
  return [
    ...(fresh ? [] : ['the look-back is older than this piece: look back on what happened since']),
    ...(learned(text) ? [] : ['the look-back lacks its last sentence: "We learned ..., so from now on ..."']),
    ...(changed || nothingNew(text) ? [] : ['the look-back names no file that was really changed since the job began: "changed: FILE". '
      + 'A lesson counts when the next maker is handed a different page, check or tool: something of a department, of stock or a master. '
      + 'If there was nothing to learn, say why: "Nothing new: ..."']),
    ...(won(text).length > kept ? ['the look-back says that something was won, and nothing new stands where it says it is kept: a card in stock, or a master'] : []),
    ...(won(text).length || nothingWon(text) ? [] : ['what did you win? One line for each new look, trick or tool, so that the next maker calls it and nobody pays for it twice: '
      + '"Won: what, in plain words -> kept: FILE". Or "Nothing won: ..." and why']),
  ];
}
