/** The doors of the short lines: `POST /api/short` answers with what is there, at once; `/api/short-setting` is the model that writes them. */
import type { Allowance } from '../../../core/rules/pace.ts';
import { Refused } from '../../../core/refused.ts';
import { MODELS, MOST_ASKS, roomFor, type Ask, type Lines, type Part, type ShortModel, type Summaries } from '../../shared/short.ts';
import { readInUse } from '../accounts/file.ts';
import { sourceOf, type Text } from '../model/short.ts';
import { isHot, paceState, weekOf } from '../news/pace.ts';
import { production } from '../production.ts';
import { settingsOf } from '../director/settings.ts';
import { askForLines } from '../short/ask.ts';
import { deskOf, type Parts } from '../short/desk.ts';
import { roomStretch } from '../short/room.ts';
import { readLines, readModel, writeLines, writeModel } from '../short/store.ts';

const MOST_PARTS = 40;
const MOST_PART = 4_000;

export interface ShortParts { allowance(): Promise<Allowance | undefined>; ask?: typeof askForLines; later?: Parts['later'] }

const isPart = (p: unknown): p is Part => typeof (p as Part)?.who === 'string' && typeof (p as Part).text === 'string';

export function shortDoor(root: string, { allowance, ask = askForLines, later }: ShortParts) {
  const desk = deskOf({
    model: () => readModel(root),
    async rests() {
      if (readInUse(root).outside) return 'outside';
      const known = await allowance();
      if (!known) return undefined;
      const now = Date.now();
      return isHot(paceState({ at: now, week: known, five: known.five }, weekOf(settingsOf(root), new Date(now)))) ? 'pace' : undefined;
    },
    ask: (model, system, words) => ask(readInUse(root).folder, model, system, words),
    read: () => readLines(root),
    write: (kept) => writeLines(root, kept),
    later,
  });

  function textOf({ kind, ref, shown, parts }: Ask): Text | undefined {
    const from = kind === 'room' ? (typeof ref === 'string' ? roomStretch(root, ref, production.patron) : undefined)
      : (kind === 'notice' || kind === 'command') && Array.isArray(parts) && typeof shown === 'string'
        ? { shown, parts: parts.filter(isPart).slice(0, MOST_PARTS).map((p) => ({ who: p.who, text: p.text.slice(0, MOST_PART) })) } : undefined;
    const text = from && sourceOf(kind, from.parts, from.shown, production.patron);
    return text ? { kind, text, ...(kind === 'command' ? {} : { most: roomFor(kind, from!.shown) }) } : undefined;
  }

  return {
    lines(data: { asks?: unknown }): Lines {
      if (readModel(root) === 'off') return { lines: {}, wait: false, off: true };
      const asks = (Array.isArray(data?.asks) ? data.asks as Ask[] : []).filter((a) => typeof a?.id === 'string').slice(0, MOST_ASKS);
      const { lines, wait } = desk.lines(asks.map(textOf));
      return { lines: Object.fromEntries(asks.flatMap((a, i) => (lines[i] ? [[a.id, lines[i]]] : []))), wait };
    },
    state: (): Summaries => desk.state(),
    choose(data: { model?: unknown }): Summaries {
      if (!MODELS.includes(data?.model as ShortModel)) throw new Refused('there is no such model');
      writeModel(root, data.model as ShortModel);
      return desk.state();
    },
  };
}
export type ShortDoor = ReturnType<typeof shortDoor>;
