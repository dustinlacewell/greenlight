/** The note on a thing that is no place of the film, a bet or a part we own: it says itself what it is on. Pure. */
export const sayingOn = (called: string, words: string): string => `On "${called.replace(/"/g, "'")}"${words && `: ${words}`}`;
