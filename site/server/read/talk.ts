import { unix } from '../../../core/formats/text.ts';

export interface Said { who: string; time: string; body: string }

/** The heading of a day is nobody's words. */
const DAY = /^# \d{4}-\d\d-\d\d\s*$/;
const TURN = /^\*\*(\d{1,2}:\d\d) ([^:*\n]{1,40}):\*\* *(.*)$/;

/** A talk.md: a new voice starts at "**hh:mm who:** words" (docs/formats/room-talk.md), at "## who, hh:mm", or at "**who, 3.**". */
export function readTalk(text: string): Said[] {
  const out: Said[] = [];
  const start = /^(?:## +([^\n]+)|\*\*([a-zA-Z][\w -]{1,20}), ([^*\n]{1,40})\*\*[ :]*(.*))$/;
  for (const line of unix(text).split('\n')) {
    if (DAY.test(line)) continue;
    const turn = TURN.exec(line);
    if (turn) { out.push({ who: turn[2].trim(), time: turn[1], body: turn[3] }); continue; }
    const m = start.exec(line);
    if (m) {
      const head = m[1] ?? `${m[2]}, ${m[3]}`;
      const who = head.split(/[,:(]/)[0].replace(/\*/g, '').trim();
      out.push({ who, time: /\b(\d{1,2}:\d\d)\b/.exec(head)?.[1] ?? '', body: m[4] ?? '' });
    } else if (out.length) out[out.length - 1].body += `\n${line}`;
    else if (line.trim() && !/^(---|#|\w+:)/.test(line)) out.push({ who: 'maker', time: '', body: line });
  }
  return out.map((s) => ({ ...s, body: s.body.trim() })).filter((s) => s.body);
}
