import { frontMatter } from '../../../core/formats/pages.ts';
import { stamp } from '../../../core/formats/times.ts';
import { type Read } from '../../../core/formats/text.ts';

export interface Gate { ts: number; when: string; task: string; name: string; shut: boolean; answers: string[] }

/** departments/production/open/gates.md, as `greenlight gate` writes it. */
export function readGates(text: string, now = new Date()): Read<Gate> {
  const out: Read<Gate> = { items: [], bad: [] };
  for (const block of frontMatter(text).body.split(/^## /m).slice(1)) {
    const [head = '', ...rest] = block.split('\n');
    const m = /^((?:\d{4}-)?\d\d-\d\d \d\d:\d\d) \| (\w+) \| (.+) \| (\w+)\s*$/.exec(head);
    if (!m) {
      out.bad.push(`gates.md: a gate is not in its shape: ${head.slice(0, 60)}`);
      continue;
    }
    const answers = rest.flatMap((l) => /^\d+\. (.*)$/.exec(l)?.[1] ?? []);
    out.items.push({ ts: stamp(m[1], now), when: m[1], task: m[2], name: m[3].trim(), shut: m[4] !== 'open', answers });
  }
  return out;
}
