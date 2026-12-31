/**
 * What every reader of the core makes of each page of the invented production, and who is told of what in a long feed, is kept in
 * recorded/. Where a change is meant, `npx vitest run test/core/recorded.test.ts -u` writes it anew: read its difference.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { newestBegun, begun } from '../../../core/formats/begun.ts';
import { jobs } from '../../../core/formats/board.ts';
import { eventLine, events, type Placed } from '../../../core/formats/feed.ts';
import { lineOf, strangers } from '../../../core/formats/first-sight.ts';
import { gateQuestions, newestGate } from '../../../core/formats/gates.ts';
import { changedFiles, learned, nothingNew, nothingWon, openLines, won } from '../../../core/formats/lookbacks.ts';
import { lookerSays, masterOf } from '../../../core/formats/masters.ts';
import { answersChoice, notes } from '../../../core/formats/notes.ts';
import { faults, head, what } from '../../../core/formats/pages.ts';
import { passagesOf } from '../../../core/formats/passages.ts';
import { questions } from '../../../core/formats/questions.ts';
import { masked } from '../../../core/formats/record.ts';
import { sent } from '../../../core/formats/sent.ts';
import { called, tradeOf, turns } from '../../../core/formats/talk.ts';
import { byName, unix } from '../../../core/formats/text.ts';
import { verdicts } from '../../../core/formats/verdicts.ts';
import { wants } from '../../../core/formats/wants.ts';
import { areaOrder, pieces } from '../../../core/formats/way.ts';
import { readWords } from '../../../core/formats/wordlist.ts';
import { signsIn, thingsIn } from '../../../core/rules/named-things.ts';
import { leaks } from '../../../core/rules/offer.ts';
import { bare } from '../../../core/rules/search.ts';
import { signOf } from '../../../core/rules/signs.ts';
import { due, unopened } from '../../../core/rules/told.ts';
import { filesBelow } from '../../../core/store/files.ts';
import { dice } from '../dice.ts';

const FOLDER = join(import.meta.dirname, '../invented');
const LEFT_OUT = /(^|\/)(\.git|node_modules|cache|output|__pycache__)$/;
const TRADES = ['light', 'sound', 'camera', 'motion', 'production', 'matter', 'cut'];
const NEEDS = ['the wall looks like plastic', 'the water moves too fast in the harbour', 'soft light from the lamp'];

interface Reader { pages: RegExp; mine(text: string, name: string): unknown }
const READERS: Record<string, Reader> = {
  heads: { pages: /\.md$/, mine: (t) => [head(t), what(t), faults(t)] },
  passages: { pages: /\.(md|py)$/, mine: (t, name) => { const p = passagesOf(name, t); return [p.title, p.what, p.passages.map((x) => [x.line, x.heading, x.text, x.fault])]; } },
  'bare words': { pages: /\.md$/, mine: (t) => bare(t).join(' ') },
  leaks: { pages: /departments.*\.md$/, mine: (t) => leaks(t, ['harbour', 'first-boat'], ['the wall is far too close to us']).map((l) => [l.line, l.what, l.words]) },
  masks: { pages: /\.md$/, mine: (t) => masked(t) },
  notes: { pages: /notes\.md$/, mine: (t) => notes(t).filter((n) => /^- \[[ x]/.test(n.line)).map((n) => [n.at, n.about, n.done ? n.words : n.words.split(' -> ')[0], n.done ? n.answer ?? '' : '', n.files, !!n.marked, answersChoice(n)]) },
  questions: { pages: /questions\.md$/, mine: (t) => questions(t).map((q) => [q.question, q.answer ?? '']) },
  verdicts: { pages: /verdicts\/.*\.md$/, mine: (t) => verdicts(t).map((v) => [v.title, v.file, v.words, v.at, v.where, v.grade, v.about, v.cameOfIt, v.pictures]) },
  sent: { pages: /sent\.md$/, mine: (t) => sent(t).map((s) => [s.at, s.file, s.mark, s.note]) },
  board: { pages: /board\.md$/, mine: (t) => jobs(t).map((j) => [j.place, j.stage, j.who, j.began, j.minutes, j.handsOver]) },
  begun: { pages: /begun\.md$/, mine: (t) => begun(t).map((b) => [b.at, b.job, b.place, b.departments, newestBegun(t, b.job)!.at]) },
  wants: { pages: /wants\.md$/, mine: (t) => wants(t).map((w) => [w.at, w.job, w.words, w.signed, w.line]) },
  gates: { pages: /gates\.md$/, mine: (t) => ['hour', 'start', 'sheet', 'film'].map((g) => newestGate(t, g)?.at ?? null) },
  checklists: { pages: /checks\/.*\.md$/, mine: (t) => Object.fromEntries(gateQuestions(t)) },
  ways: { pages: /the-way-through\.md$/, mine: (t) => pieces(t).map((p) => [p.piece, p.name, p.happens]) },
  areas: { pages: /the-work\.md$/, mine: (t) => areaOrder(t).map((a) => a.area) },
  'look-backs': { pages: /look-backs\/.*\.md$|journal\.md$/, mine: (t) => [changedFiles(t), won(t).map((w) => [w.what, w.file]), learned(t), nothingNew(t), nothingWon(t), openLines(t, TRADES).map((l) => [l, signOf(l)])] },
  talks: { pages: /talk\.md$/, mine: (t) => [turns(t).map((x) => [x.time, x.who, x.words]), [...called(t)].sort()] },
  feeds: { pages: /feed\.jsonl$/, mine: (t) => events(t).map((e) => [e.id, e.when, e.who, e.what, e.of ?? '', e.to ?? '', e.kind ?? '', e.file ?? '', e.at ?? null, e.words, e.pictures ?? [], e.touches ?? [], e.asks ?? '']) },
  masters: { pages: /masters\/.*\.md$/, mine: (t) => { const m = masterOf('boat', t); return [m ? [m.places, m.program, m.picture, Object.fromEntries(m.must)] : null, lookerSays(t)]; } },
  words: { pages: /words\.md$/, mine: (t) => { const { things, signs: seen } = readWords(t); return [things.map((x) => [x.names, x.see, x.first]), seen.map((s) => [s.seen, s.cause, s.first]), NEEDS.map((n) => [thingsIn(n, things).map((x) => x.name), signsIn(n, seen).map((s) => s.seen)])]; } },
  'first sights': { pages: /sight.*\.md$/, mine: (t) => [strangers(t), lineOf(t, 'film'), lineOf(t, 'verdict')] },
};

/** Feeds of two pieces and an area, where some comment on others and call them. */
function madeUp(): Placed[] {
  const d = dice(3);
  const out: Placed[] = [];
  for (let k = 0; k < 80; k++) {
    const who = d.one(['light-1', 'sound-2', 'quay-3', 'director', 'patron']), post = out.filter((e) => e.what === 'post').at(-1 - d.whole(3));
    const words = d.one(['The far wall is gone, and the water stands still.', 'Yes.', '@sound: is this too loud?', '@quay-3 look at the lamp', 'darker, please, and slower than the one of yesterday evening was']);
    const base = { id: `${who}-${k}`, when: `2027-03-02T10:00:${String(k % 60).padStart(2, '0')}`, who, words };
    if (!post || d.whole(3) === 0) out.push({ ...base, what: 'post', kind: d.one(['test', 'question', 'other']), place: d.one(['harbour', 'harbour/quay', 'garden/gate']), ...(d.whole(2) ? { file: 'studio/output/a/b.png' } : {}) });
    else out.push({ ...base, what: 'comment', of: post.id, place: post.place, ...(d.whole(2) && out.at(-1)!.what === 'comment' ? { to: out.at(-1)!.id } : {}) });
  }
  return out;
}

/** Of these kinds the invented production has no page. */
const MORE: [name: string, text: string][] = [
  ['wants.md', '# Wants\n\n- [ ] 2027-03-02 14:05 | rope-light | I want "fog", and no lamp\n- [x] 2027-03-02 13:00 | rope-sound | It creaks -> yes\n- [ ] soon | nobody | no day\n'],
  ['checks/director.md', '# Checks\n\n## start\n1. Who is it for?\n2. What is new in it,\n   and for whom?\n\nWords between.\n\n## show\n1. Did you watch it whole?\n- no question\n\n## Other things\nNone.\n'],
  ['harbour/room/feed.jsonl', '{"id": "keel-1", "when": "2027-03-02T14:00:00", "who": "keel", "what": "post", "kind": "test", "file": "a.png", "words": "Größer \\"so\\"", "touches": ["sound"], "asks": "Loud?"}\n{"id": "half\n[1]\n7\n{"id": "x"}\n\n{"id": "bell-1", "when": "2027-03-02T14:01:00", "who": "bell", "what": "comment", "of": "keel-1", "to": "keel-1", "at": 0.0, "words": "", "pictures": ["b.png"]}\n'],
  ['masters/boat.md', '---\nwhat: the boat\n---\n# The boat\nplaces: harbour, sea\nprogram: tilt.py\npicture: old.png\n\n## Must be there\n1. mud that shines\n2. one end lands first\n\n## Kept for later\n3. a lamp\n'],
  ['masters/an-answer.md', 'Here:\n- **Boat 1** no | black\nboat 2: Weak | both ends\nIt is lovely, yes.\n'],
  ['words.md', '# Words\n## Things\n| thing | also called | see also | open first |\n|---|---|---|---|\n| wall | the far one, a harbour wall | water | masters/wall.md, stock/wall |\n| tone curve | film look | | stock/curve |\n\n## Signs\n| what you see | likely cause | open first |\n|---|---|---|\n| the wall looks like plastic, too smooth | one gloss | wet.md |\n'],
  ['first-sight/tilt.md', '# Tilt\n- meant: a boat falls\n- film: `a.mp4` abc\n- verdict: partly\n- nobody saw: the rope\n\n## Stranger 1\nA boat.\n\n## The answer\nx\n\n## Stranger 2\nA door.\n'],
];
const lines = (of: unknown[]): string => `${of.map((one) => JSON.stringify(one)).join('\n')}\n`;

it.each(Object.entries(READERS))('%s', async (name, { pages, mine }) => {
  const invented = filesBelow(FOLDER, (path) => !LEFT_OUT.test(path)).map((file): [string, string] => [file, unix(readFileSync(join(FOLDER, file), 'utf8'))]);
  const read = [...invented, ...MORE].filter(([file]) => pages.test(file)).sort(([a], [b]) => byName(a, b));
  expect(read).not.toEqual([]);
  await expect(lines(read.map(([file, text]) => [file, mine(text, file)]))).toMatchFileSnapshot(`recorded/${name.replace(' ', '-')}.jsonl`);
});

it('who is told of what in the feeds', async () => {
  const all = madeUp();
  const [everyone, places] = [[...new Set(all.map((e) => e.who))], [...new Set(all.map((e) => e.place))]];
  const asked = everyone.flatMap((me, k) => [false, true].map((posted) => ({
    me, names: [tradeOf(me)], follows: places.filter((_, i) => i % 3 === k % 3), told: new Set(all.filter((_, i) => i % 7 === k % 7).map((e) => e.id)), togetherAt: 5000, now: 5000 + 600 * (k % 3), posted, all: k % 4 === 0,
  })));
  await expect(lines(asked.map((a) => [a.me, a.posted, due(all, a), unopened(all, a.me, [...a.told])]))).toMatchFileSnapshot('recorded/told.jsonl');
});
