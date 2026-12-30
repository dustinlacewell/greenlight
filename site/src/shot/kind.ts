import type { MediaKind } from '../../../core/formats/kinds.ts';

export const kindOfPath = (path: string): MediaKind =>
  /\.(mp4|webm|mov)$/i.test(path) ? 'video' : /\.(wav|mp3|ogg|flac)$/i.test(path) ? 'audio' : 'image';
