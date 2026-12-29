/** The pictures and films a message names, by their path from the top of the production in back quotes. Pure. */
const MEDIA = /\.(mp4|webm|mov|wav|mp3|ogg|flac|png|jpe?g|webp)$/i;
const MOST = 6;
export const filmPaths = (words: string): string[] =>
  [...new Set([...words.matchAll(/`([^`\n]+)`/g)].map((m) => m[1].replaceAll('\\', '/').replace(/^\.\//, '')))]
    .filter((p) => MEDIA.test(p) && p.includes('/') && !/^(\/|[a-z]:)/i.test(p) && !p.split('/').includes('..')).slice(0, MOST);
