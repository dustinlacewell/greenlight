/**
 * Ready answers to "why", so that a thumb says it in one tap and no keyboard. Each is true of any film, picture or
 * sound; the grade or the pick beside it says which way it is meant. Pure.
 */
export interface Subject { kind: 'film' | 'picture' | 'sound'; good: boolean; sounding?: boolean }

export function reasons({ kind, good, sounding }: Subject): string[] {
  const last = good ? 'More of this' : 'Too slow';
  if (kind === 'film') return ['The picture', 'The movement', ...(sounding ? ['The sound'] : []), last];
  if (kind === 'picture') return ['The light', 'The shapes', ...(good ? ['More of this'] : [])];
  return [last];
}

/** How a tapped reason stands in the crew's page, with what was typed after it. */
export const reasonWords = (reason: string, typed: string): string =>
  [`${reason}.`, typed.trim()].filter(Boolean).join(' ');
