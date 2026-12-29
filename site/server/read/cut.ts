/** cut.json: the owner's order of the film (docs/formats/cut.md). Pure. */
import { createHash } from 'node:crypto';
import type { Cut, CutClip } from '../../shared/cut.ts';

export const FORMAT = 2;

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isSecond = (v: unknown): boolean => v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= 0);
const once = (list: string[]): boolean => new Set(list).size === list.length;

const isClip = (c: any): c is CutClip => isText(c?.id) && isText(c.shot) && (c.file === undefined || isText(c.file))
  && isSecond(c.from) && isSecond(c.to) && (c.to === undefined || c.to > (c.from ?? 0));

/** Its shape, and each section and each clip with an id of its own. */
export function isCut(v: any): v is Cut {
  if (!Array.isArray(v?.sections) || !v.stands || typeof v.stands !== 'object' || Array.isArray(v.stands)) return false;
  if (!v.sections.every((s: any) => isText(s?.id) && isText(s.name) && Array.isArray(s.clips) && s.clips.every(isClip))) return false;
  return Object.values(v.stands).every(isText) && once(v.sections.map((s: any) => s.id)) && once(v.sections.flatMap((s: any) => s.clips.map((c: any) => c.id)));
}

const bareClip = ({ id, shot, file, from, to }: CutClip): CutClip =>
  ({ id, shot, ...(file ? { file } : {}), ...(from ? { from } : {}), ...(to === undefined ? {} : { to }) });
/** The order alone, without what else was sent or written beside it. */
export const bare = ({ sections, stands }: Cut): Cut => ({ sections: sections.map(({ id, name, clips }) => ({ id, name, clips: clips.map(bareClip) })), stands });

/** Throws where the page is broken: nobody may write a new one over it. */
export function parseCut(text: string): Cut {
  const said = JSON.parse(text.replace(/^\uFEFF/, ''));
  const cut = { sections: said?.sections, stands: said?.stands ?? {} };
  if (said?.version !== FORMAT || !isCut(cut)) throw new Error('cut.json is not in its shape');
  return bare(cut);
}

export const cutText = (cut: Cut): string => `${JSON.stringify({ version: FORMAT, ...bare(cut) }, null, 1)}\n`;

/** Another one after each writing, also when the words are the same again. No file has none. */
export const stampOf = (text: string, mtime: number): string => (text ? `${mtime}-${createHash('sha1').update(text).digest('hex').slice(0, 12)}` : '');
