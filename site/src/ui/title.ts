/**
 * What a file is, in words made from where it lies: scene, shot, and for a picture the job. A film is called by its
 * place alone: the folder it lies in says nothing to the patron. Its name is kept for small print. Pure.
 */
import type { Index } from '../film-index.ts';
import { binName, jobOf } from '../shot/takes.ts';

/** Folders that say nothing about a job. */
const PLAIN = new Set(['other', 'output', 'dailies', 'production', 'studio', 'film']);

/** Folders where tries lie loose: there the name of the file says more than the folder. */
const LOOSE = new Set(['try', 'tries', 'stills', 'work']);
const stem = (path: string): string => path.slice(path.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');

/** "look-7-sea-before-it-rises.png" reads as "Sea before it rises": without the count in front, where enough is left to say it. */
export function ownWords(path: string): string {
  const counted = /^[a-z]+\d*-\d+-(.+)$/i.exec(stem(path))?.[1];
  return binName(counted && counted.split('-').length > 2 ? counted : stem(path)).replaceAll('_', ' ');
}

export function titleOf(path: string, index: Index): string {
  const shot = index.shotWithFile(path);
  const linked = shot ? undefined : index.talk('film').find((e) => e.file === path)?.links[0];
  const scene = shot ? index.sceneOf(shot.id) : index.scenes.find((c) => c.shelf.some((m) => m.path === path));
  const place = shot ? [scene?.name, shot.name] : [linked ? index.nameOf(linked) : scene?.name];
  const film = /\.(mp4|webm|mov)$/i.test(path);
  const job = jobOf(path, shot?.id ?? '');
  const words = [...place, film || PLAIN.has(job) || job === shot?.id ? undefined : binName(LOOSE.has(job) ? stem(path) : job)].filter(Boolean);
  return words.length ? words.join(' · ') : film ? 'A film' : /\.(wav|mp3|ogg|flac)$/i.test(path) ? 'A sound' : 'A picture';
}
