/** What waits for the patron. Pure. */
import type { Choice, Entry, Section, Waiting } from '../../shared/types.ts';
import { decides, inWords, TOOK } from '../../shared/choice-words.ts';
import { byDrawing } from '../../shared/drawn.ts';
import { kindOf } from '../media/kinds.ts';
import { offeredThen, replaced } from './choice.ts';
import type { Sources } from './sources.ts';

/** A showing this much later, of the same kind and of the same thing, takes the place of an earlier one. */
const AGAIN = 30 * 60_000;

/**
 * What a file is a version of: its folder and its name up to the first number. So tilt-2 takes the place of
 * tilt-1, and never that of another film of the same part. Pure.
 */
export function workOf(file: string): string {
  const cut = file.lastIndexOf('/') + 1;
  const name = file.slice(cut).replace(/\.[^.]+$/, '');
  return file.slice(0, cut) + name.replace(/\d.*$/, '').replace(/[-_ ]+$/, '');
}

/**
 * The showings that may still be asked about, newest first, each file once: all but those a later one of the same kind
 * (film, picture, sound) and the same thing has taken the place of. The thing is the shot; a file that belongs only to
 * a whole part of the film (`shots` does not know it) stands for its own work, as a part holds many. So a still never
 * takes away a film, and one film of an area never another. Pure.
 */
export function standingShowings(entries: Entry[], shots: ReadonlySet<string>): Entry[] {
  const shown = entries.filter((e) => e.kind === 'shown' && !!e.file).sort((a, b) => b.ts - a.ts);
  const as = (e: Entry) => `${kindOf(e.file!)}|${e.links[0] && shots.has(e.links[0]) ? e.links[0] : workOf(e.file!)}`;
  const latest = new Map<string, number>();
  for (const e of shown) if (!latest.has(as(e))) latest.set(as(e), e.ts);
  const seen = new Set<string>();
  return shown.filter((e) => {
    if (seen.has(e.file!)) return false;
    seen.add(e.file!);
    return latest.get(as(e))! - e.ts <= AGAIN;
  });
}

/** A choice is over once the patron has judged something else of the same shot that came to them later: the work went on. Pure. */
function wentOn({ thing, ts, options }: Choice, entries: Entry[]): boolean {
  const offered = new Set(options.map((o) => o.media.path));
  const later = new Set(entries.filter((e) => e.kind === 'shown' && e.file && e.ts > ts && !offered.has(e.file)).map((e) => e.file));
  return entries.some((e) => !!e.grade && later.has(e.file) && e.links.includes(thing));
}

/**
 * The files they answered in a note, and when last. On a film or a picture any word of theirs is an answer, wherever on
 * the site they wrote it. A frame they drew on is not: they may mark more of them, and judge the film after that. A
 * drawing sent as the answer to its card is. The answer to a choice answers every option it names, and every option the
 * shot had then (a note from before it named them). Pure.
 */
function answeredInNotes(src: Sources, takenBack: ReadonlySet<string>): Map<string, number> {
  const out = new Map<string, number>();
  for (const n of src.notes) {
    if (n.words.startsWith(TOOK) || takenBack.has(n.words) || (n.marked && !byDrawing(n.words))) continue;
    const files = n.file ? [n.file] : decides(n.words) || inWords(n.words) ? [...(n.files ?? [])] : [];
    if (decides(n.words)) files.push(...offeredThen(src.timeline, src.sent, n.id, n.ts));
    for (const file of files) out.set(file, Math.max(n.ts, out.get(file) ?? 0));
  }
  return out;
}

/** Choices without an answer, showings without a verdict, and concepts without a green light. A shot that is only planned asks nothing. */
export function waiting(src: Sources, sections: Section[], entries: Entry[], choices: Choice[] = []): Waiting[] {
  // A card answered in words, with nothing picked, is answered.
  const taken = new Set(src.notes.flatMap((n) => (n.words.startsWith(TOOK) ? [n.words.slice(TOOK.length)] : [])));
  const worded = src.notes.filter((n) => inWords(n.words) && !taken.has(n.words));
  const said = answeredInNotes(src, taken);
  // A heart is an answer too: the file as they loved it is not asked about again.
  const loved = new Set(src.sent.filter((s) => s.mark && src.loved.has(s.mark)).map((s) => `${s.ts}|${s.file}`));
  const judged = new Set(src.verdicts.flatMap((v) => (v.file ? [v.file] : [])));
  const out: Waiting[] = [];
  // What is asked about in a choice, or was replaced in one, is never a row of its own.
  const inChoice = replaced(src.timeline, src.sent);
  // A choice is one row. It stands until its card is sent, or each option has its own verdict (old answers: a pick or a
  // "none").
  const open = choices.flatMap((c) => {
    const scene = sections.flatMap((s) => s.scenes).find((x) => x.shots.some((s) => s.id === c.thing));
    if (!scene) return [];
    const files = c.options.map((o) => o.media.path);
    for (const file of files) inChoice.add(file);
    const pick = scene.shots.find((s) => s.id === c.thing)!.pick;
    const decided = (!!pick && files.includes(pick)) || !!c.refused || !!c.several || !!c.marked || files.every((f) => judged.has(f)) || wentOn(c, entries);
    const row: Waiting = { type: 'choice', title: `${scene.name}: ${files.length} to choose from`, detail: 'Mark each one.',
      file: files[0], thing: c.thing, ts: c.ts };
    return decided ? [] : [row];
  });
  out.push(...open);
  // Every showing is its own row: it leaves when it is judged, when they answer it, or as standingShowings says.
  const shots = new Set(sections.flatMap((s) => s.scenes).flatMap((c) => c.shots.map((s) => s.id)));
  for (const e of standingShowings(entries, shots)) {
    const file = e.file!;
    if (inChoice.has(file) || judged.has(file) || loved.has(`${e.ts}|${file}`) || (said.get(file) ?? -1) >= e.ts) continue;
    const title = file.slice(file.lastIndexOf('/') + 1);
    out.push({ type: 'showing', title, detail: e.body, file, thing: e.links[0], ts: e.ts });
  }
  for (const shot of sections.flatMap((s) => s.scenes).flatMap((c) => c.shots)) {
    if (shot.state === 'concept' && !shot.green && !worded.some((n) => n.id === shot.id))
      out.push({ type: 'concept', title: shot.name, detail: shot.line, thing: shot.id, file: shot.best?.path, ts: 0 });
  }
  return out;
}
