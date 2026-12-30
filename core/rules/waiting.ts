/** What of everything that was shown still waits for the patron's word (docs/formats/sent-list.md). Pure. */
import { byDrawing, decides, settles, standing as standingLine, takenBack, TOOK } from '../formats/answers.ts';
import { kindOf } from '../formats/kinds.ts';
import { answersChoice, type Note } from '../formats/notes.ts';
import type { Sent } from '../formats/sent.ts';
import { byName } from '../formats/text.ts';
import { isGrade, type Verdict } from '../formats/verdicts.ts';
import { offered, offeredThen, replaced, type Offered } from './choices.ts';
import { firstShot, isAbout, type Shot } from './shots.ts';

/** The pages this rule reads. `sent`: newest first. `loved`: the marks of the hearts. `notes`: oldest first. */
export interface Seen { shots: readonly Shot[]; sent: readonly Sent[]; verdicts: readonly Pick<Verdict, 'file' | 'title' | 'grade'>[]; loved: ReadonlySet<string>; notes: readonly Note[] }
/** Is this file there? An option whose file is gone is left out. */
export type There = (file: string) => boolean;

/** A showing this much later, of the same kind and of the same thing, takes the place of an earlier one. */
const AGAIN = 30;
const minutes = (at: string) => Date.parse(`${at.replace(' ', 'T')}:00Z`) / 60_000;

/** What a file is a version of: its folder and its name up to the first number. So tilt-2 takes the place of tilt-1, and never that of another film of the same part. */
export function workOf(file: string): string {
  const cut = file.lastIndexOf('/') + 1;
  return file.slice(0, cut) + file.slice(cut).replace(/\.[^.]+$/, '').replace(/\d.*$/, '').replace(/[-_ ]+$/, '');
}

/**
 * The showings that may still be asked about, newest first, each file once: all but those a later one of the same kind
 * (film, picture, sound) and the same thing has taken the place of. The thing is the shot; a file that belongs to no
 * shot stands for its own work, as a part of the film holds many. So a still never takes away a film, and one film of
 * an area never another.
 */
export function standing(shots: readonly Shot[], sent: readonly Sent[]): Sent[] {
  const shown = [...sent].sort((a, b) => byName(b.at, a.at)).map((s) => ({ ...s, thing: `${kindOf(s.file)}|${firstShot(shots, { file: s.file, text: s.note })?.id ?? workOf(s.file)}` }));
  const latest = new Map<string, string>();
  for (const s of shown) if (!latest.has(s.thing)) latest.set(s.thing, s.at);
  const seen = new Set<string>();
  return shown.filter((s) => {
    if (seen.has(s.file)) return false;
    seen.add(s.file);
    return !(minutes(latest.get(s.thing)!) - minutes(s.at) > AGAIN);
  });
}

/**
 * The files they answered in a note, and when last. On a film or a picture any word of theirs is an answer, wherever on
 * the site they wrote it. A frame they drew on is not: they may mark more of them, and judge the film after that. A
 * drawing sent as the answer to its card is. The answer to a choice answers every option it names, and every option the
 * shot had then (a note from before it named them).
 */
function answeredInNotes({ shots, sent, notes }: Seen): Map<string, string> {
  const taken = takenBack(notes.map((n) => n.spoken));
  const out = new Map<string, string>();
  for (const n of notes) {
    if (n.spoken.startsWith(TOOK) || taken.has(n.spoken) || (n.marked && !byDrawing(n.spoken))) continue;
    const files = answersChoice(n) || (n.files.length === 1 && !n.files[0].endsWith('/')) ? [...n.files] : [];
    if (decides(n.spoken)) files.push(...offeredThen(shots, sent, n.about, n.at));
    for (const file of files) if (n.at > (out.get(file) ?? '')) out.set(file, n.at);
  }
  return out;
}

export interface Choice extends Offered { isOpen: boolean }
/** The newest choice of each shot, with the options that are still there. */
export const choicesNow = (seen: Seen, there: There): Choice[] => offered(seen.shots, seen.sent)
  .map((c) => ({ ...c, options: c.options.filter((o) => kindOf(o.file) && there(o.file)) })).filter((c) => c.options.length > 1)
  .map((c) => ({ ...c, isOpen: isOpen(seen, c) }));

/** It stands until its card is sent, until each option has its own verdict, or until the work went on. */
function isOpen(seen: Seen, { shot, at, options }: Offered): boolean {
  const own = seen.shots.find((s) => s.id === shot)!;
  const files = options.map((o) => o.file);
  const line = standingLine(seen.notes.filter((n) => n.about === shot && n.at >= at).map((n) => n.spoken));
  const judged = new Set(seen.verdicts.map((v) => v.file));
  return !((own.pick && files.includes(own.pick)) || settles(line) || files.every((f) => judged.has(f)) || wentOn(seen, own, at, files));
}
/** They judged something else of the same shot that came to them later. */
function wentOn({ sent, verdicts }: Seen, shot: Shot, at: string, files: string[]): boolean {
  const later = new Set(sent.filter((s) => s.at > at && !files.includes(s.file)).map((s) => s.file));
  return verdicts.some((v) => isGrade(v.grade) && later.has(v.file) && isAbout(shot, { file: v.file, text: v.title }));
}

/** The showings that wait on their own, newest first. What is asked about in a choice, or was replaced in one, is never one of them. */
export function waitingAlone(seen: Seen, choices: readonly Choice[]): Sent[] {
  const inChoice = new Set([...replaced(seen.shots, seen.sent), ...choices.flatMap((c) => c.options.map((o) => o.file))]);
  const judged = new Set(seen.verdicts.map((v) => v.file));
  const answered = answeredInNotes(seen);
  // A heart is an answer, too: the file as they loved it is not asked about again.
  return standing(seen.shots, seen.sent).filter((s) => !inChoice.has(s.file) && !judged.has(s.file) && !seen.loved.has(s.mark) && (answered.get(s.file) ?? '') < s.at);
}

/** All showings that wait, as they stand in the list: those on their own, and the options of each open choice. */
export function waiting(seen: Seen, there: There): Sent[] {
  const choices = choicesNow(seen, there);
  const asked = new Set(choices.filter((c) => c.isOpen).flatMap((c) => c.options.map((o) => o.file)));
  const alone = new Set(waitingAlone(seen, choices).map((s) => `${s.at}|${s.file}`));
  const found = seen.sent.filter((s) => asked.has(s.file) || alone.has(`${s.at}|${s.file}`));
  return found.filter((s, k) => found.findIndex((x) => x.file === s.file) === k);
}
