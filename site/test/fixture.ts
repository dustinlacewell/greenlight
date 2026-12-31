/** A small copy of a film's folder, with every file of the design's table in it, in a temporary place. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { viewOf } from '../server/production.ts';
import { readSettings } from '../../core/formats/settings.ts';

export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const page = (what: string, body: string) => `---\nwhat: ${what}\nstate: raw\nbasis: seen\nfrom: the place maker\n---\n${body}`;

const timeline = {
  film: { title: 'The Test Film', minutes: 5 },
  states: ['planned'],
  sections: [{ id: 'stone', name: 'Stone', scenes: [{
    id: 'opening', name: 'The opening', seconds: 180, domain: 'opening', knows: 'It is a door.', shelf: ['studio/output/old/opening-*'],
    keep: 'a field the site does not know',
    shots: [
      { id: 'quay-gate', name: 'The quay gate', seconds: 75, state: 'test', line: 'One door.', where: ['studio/areas/opening/quay-gate', 'studio/output/opening/quay-gate'] },
      { id: 'second-door', name: 'The second gate', seconds: 30, state: 'concept', line: 'Another.', where: [] },
      { nameless: true },
    ],
  }] }],
};

/** What the site takes from these settings; a refused one throws its sentence. */
export function viewed(settings: object) {
  const read = readSettings(JSON.stringify(settings));
  if ('refused' in read) throw new Error(read.refused);
  return viewOf('/x', read.settings);
}

export function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'greenlight-test-'));
  const put = (rel: string, data: string | Buffer) => {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), data);
  };
  put('studio/vision/timeline.json', JSON.stringify(timeline, null, 1));
  put('studio/output/opening/quay-gate/door.png', PNG);
  put('studio/output/opening/quay-gate/door.mp4', Buffer.from('0123456789'));
  put('studio/areas/opening/quay-gate/idea.md', page('the idea', '# The quay gate\n\nDoors on doors.'));
  put('studio/areas/opening/quay-gate/talk.md', '## camera, 02:58\nWe stand by the left wall.\n\n**real, 2.** Agreed.\n');
  put('studio/areas/opening/the-way-through.md', page('the order of the pieces', '# The opening: the way through\n\nOne door.'));
  put('studio/verdicts/sent.md', page('shown', '# Shown\n\n- 2026-12-26 16:23 | `studio/output/opening/quay-gate/door.png` | 0b5cfa | Rough\n'
    + '- 2026-12-26 17:00 | `studio/output/opening/quay-gate/door.mp4` | 1b5cfa | A move\n- broken line\n'));
  put('studio/verdicts/opening.md', page('verdicts', '# Verdicts\n\n## A door\n- **the work:** `studio/output/opening/quay-gate/door.png`\n'
    + '- **words:** "nice door" (2026-12-26 16:30; said to the director)\n- **verdict:** liked\n- **about:** matter\n\n## Broken\nno fields\n'));
  put('studio/vision/notes.md', page('notes', '# Notes\n\n- [x] 2026-12-26 12:00 | quay-gate | @2.5s (0.5,0.25) darker [on `a.mp4`] -> done: darker\n'
    + '- [ ] not a note\n'));
  put('studio/departments/production/checks/director.md', page('lists', '# Lists\n\n## hour\nStops: going round.\n1. What is new?\n'));
  put('studio/departments/production/open/gates.md', page('gates', '# Gates\n\n## 12-26 16:23 | hour | now | open\n1. The seven beats of the opening\n\n'
    + '## broken gate\n'));
  put('studio/departments/production/open/board.md', page('board', '# The board\n\n'
    + '| scene | stage | who | began | minutes | what |\n|---|---|---|---|---|---|\n'
    + '| opening | test | place maker | 12-26 16:09 | 90 | seven stills |\n| opening | test | broken | yesterday | soon | x |\n\n'
    + '**The scene in hand: the opening. Dailies at 19:30.**\n'));
  const back = page('a look back at the opening', '# Look back\n\n- [ ] missing: a measure.\n');
  put('studio/departments/production/open/look-backs/place.md', back);
  /** A question on the page, as the crew asks it. */
  const ask = (question: string, first: string, second: string, about = 'opening', picture = '') => put('studio/vision/questions.md',
    `# Questions\n\n## 2026-12-26 18:30 | q-1a2b3c4d\n- **question:** ${question}\n- **first:** ${first}\n- **second:** ${second}\n- **our pick:** 1\n- **about:** ${about}\n`
    + (picture && `- **picture:** \`${picture}\`\n`));
  return { root, put, ask, remove: () => rmSync(root, { recursive: true, force: true }) };
}
