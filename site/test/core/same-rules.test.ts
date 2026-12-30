/**
 * Every reader of the core gives the same as the older Python, for each page of the invented production. For the pages of another
 * one: SAME_PAGES=FOLDER npx vitest run test/core/same-rules.test.ts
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
import { both, dice, python } from '../card/both.ts';

const FOLDER = process.env['SAME_PAGES'] ?? join(import.meta.dirname, '../invented');
const LEFT_OUT = /(^|\/)(\.git|node_modules|cache|output|__pycache__)$/;
const TRADES = ['light', 'sound', 'camera', 'motion', 'production', 'matter', 'cut'];
const NEEDS = ['the wall looks like plastic', 'the water moves too fast in the harbour', 'soft light from the lamp'];

interface Reader { pages: RegExp; mine(text: string, name: string): unknown; python: string }
const READERS: Record<string, Reader> = {
  heads: { pages: /\.md$/, mine: (t) => [head(t), what(t), faults(t)], python: '[pages.head(t), pages.what(t), list(pages.faults(t))]' },
  passages: { pages: /\.(md|py)$/, mine: (t, name) => { const p = passagesOf(name, t); return [p.title, p.what, p.passages.map((x) => [x.line, x.heading, x.text, x.fault])]; }, python: '(lambda p: [p.title, p.what, [list(x) for x in p.passages]])(passages.page(name, t))' },
  'bare words': { pages: /\.md$/, mine: (t) => bare(t).join(' '), python: '" ".join(search.bare(t))' },
  leaks: { pages: /departments.*\.md$/, mine: (t) => leaks(t, ['harbour', 'first-boat'], ['the wall is far too close to us']).map((l) => [l.line, l.what, l.words]), python: 'offer.leaks(t, ["harbour", "first-boat"], ["the wall is far too close to us"])' },
  masks: { pages: /\.md$/, mine: (t) => masked(t), python: 'record.masked(t)' },
  notes: { pages: /notes\.md$/, mine: (t) => notes(t).filter((n) => /^- \[[ x]/.test(n.line)).map((n) => [n.at, n.about, n.done ? n.words : n.words.split(' -> ')[0], n.done ? n.answer ?? '' : '', n.files, !!n.marked, answersChoice(n)]), python: '[[n.at, n.about, n.words, n.answer, n.files, n.marked, n.is_choice] for n in notes.notes(t)]' },
  questions: { pages: /questions\.md$/, mine: (t) => questions(t).map((q) => [q.question, q.answer ?? '']), python: '[[q, a] for _, q, a in notes.questions(t)]' },
  verdicts: { pages: /verdicts\/.*\.md$/, mine: (t) => verdicts(t).map((v) => [v.title, v.file, v.words, v.at, v.where, v.grade, v.about, v.cameOfIt, v.pictures]), python: '[[v.title, v.file, v.words, v.at, v.where, v.grade, v.about, v.came_of_it, v.pictures] for v in verdicts.verdicts(t)]' },
  sent: { pages: /sent\.md$/, mine: (t) => sent(t).map((s) => [s.at, s.file, s.mark, s.note]), python: '[[s.at, s.file, s.mark, s.note] for s in verdicts.sent(t)]' },
  board: { pages: /board\.md$/, mine: (t) => jobs(t).map((j) => [j.place, j.stage, j.who, j.began, j.minutes, j.handsOver]), python: '[[r.place, r.stage, r.who, r.began, r.minutes, r.hands_over] for r in jobs.rows(t)]' },
  begun: { pages: /begun\.md$/, mine: (t) => begun(t).map((b) => [b.at, b.job, b.place, b.departments, newestBegun(t, b.job)!.at]), python: '[[b.at, b.job, b.place, b.departments, jobs.newest_begun(t, b.job).at] for b in jobs.begun(t)]' },
  wants: { pages: /wants\.md$/, mine: (t) => wants(t).map((w) => [w.at, w.job, w.words, w.signed, w.line]), python: '[[w.at, w.job, w.words, w.signed, w.line] for w in jobs.wants(t)]' },
  gates: { pages: /gates\.md$/, mine: (t) => ['hour', 'start', 'sheet', 'film'].map((g) => newestGate(t, g)?.at ?? null), python: '[gates.last(t, g) for g in ("hour", "start", "sheet", "film")]' },
  checklists: { pages: /checks\/.*\.md$/, mine: (t) => Object.fromEntries(gateQuestions(t)), python: 'gates.questions(t)' },
  ways: { pages: /the-way-through\.md$/, mine: (t) => pieces(t).map((p) => [p.piece, p.name, p.happens]), python: '[[p.piece, p.name, p.happens] for p in way.pieces(t)]' },
  areas: { pages: /the-work\.md$/, mine: (t) => areaOrder(t).map((a) => a.area), python: '[a if isinstance(a, str) else a[0] for a in way.areas(t)]' },
  'look-backs': { pages: /look-backs\/.*\.md$|journal\.md$/, mine: (t) => [changedFiles(t), won(t).map((w) => [w.what, w.file]), learned(t), nothingNew(t), nothingWon(t), openLines(t, TRADES).map((l) => [l, signOf(l)])], // The older one left a "Won:" in, where the form's own question stood above it.
    python: `[lookbacks.changed_files(t), [[w[0].removeprefix('Won: '), w[1]] for w in lookbacks.won(t)], lookbacks.learned(t), lookbacks.nothing_new(t), lookbacks.nothing_won(t), [[l, signs.sign(l)] for l in lookbacks.open_lines(t, ${JSON.stringify(TRADES)})]]` },
  talks: { pages: /talk\.md$/, mine: (t) => [turns(t).map((x) => [x.time, x.who, x.words]), [...called(t)].sort()], python: '[[list(x) for x in talk.turns(t)], sorted(talk.called(t))]' },
  feeds: { pages: /feed\.jsonl$/, mine: (t) => events(t).map((e) => [e.id, e.when, e.who, e.what, e.of ?? '', e.to ?? '', e.kind ?? '', e.file ?? '', e.at ?? null, e.words, e.pictures ?? [], e.touches ?? [], e.asks ?? '']), python: '[[e.id, e.when, e.who, e.what, e.of, e.to, e.kind, e.file, e.at, e.words, list(e.pictures), list(e.touches), e.asks] for e in feed.parse(t)]' },
  masters: { pages: /masters\/.*\.md$/, mine: (t) => { const m = masterOf('boat', t); return [m ? [m.places, m.program, m.picture, Object.fromEntries(m.must)] : null, lookerSays(t)]; }, python: '(lambda m: [[m.places, m.program, m.picture, m.must] if m else None, masters.answers(t)])(masters.parse("boat", t))' },
  words: { pages: /words\.md$/, mine: (t) => { const { things, signs: seen } = readWords(t); return [things.map((x) => [x.names, x.see, x.first]), seen.map((s) => [s.seen, s.cause, s.first]), NEEDS.map((n) => [thingsIn(n, things).map((x) => x.name), signsIn(n, seen).map((s) => s.seen)])]; }, python: `(lambda ts, ss: [[[x.names, x.see, x.first] for x in ts], [list(s) for s in ss], [[[x.name for x in wordlist.named(n, ts)], [s.seen for s in wordlist.signs_of(n, ss)]] for n in ${JSON.stringify(NEEDS)}]])(*wordlist.parse(t))` },
  'first sights': { pages: /sight.*\.md$/, mine: (t) => [strangers(t), lineOf(t, 'film'), lineOf(t, 'verdict')], python: '[sight.strangers(t), sight.line(t, "film"), sight.line(t, "verdict")]' },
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

describe.skipIf(!both)('the same as the older Python', () => {
  const files = filesBelow(FOLDER, (path) => !LEFT_OUT.test(path));
  it.each(Object.entries(READERS))('%s', (_, { pages, mine, python: expression }) => {
    const given = files.filter((name) => pages.test(name)).map((name) => [name, unix(readFileSync(join(FOLDER, name), 'utf8'))]);
    const theirs = python<unknown[]>(`from greenlight.core import feed, gates, jobs, lookbacks, masters, notes, offer, pages, passages, record, search, sight, signs, talk, verdicts, way, wordlist
out = [${expression} for name, t in given]`, given);
    if (process.env['SAME_PAGES']) console.log(given.length, 'pages');
    for (const [k, [name, text]] of given.entries()) expect({ name, read: JSON.parse(JSON.stringify(mine(text, name))) }).toEqual({ name, read: theirs[k] });
  }, 120_000);

  it('who is told of what in the feeds', () => {
    const found = files.flatMap((name) => {
      const place = /([^/]+(?:\/[^/]+)?)\/room\/feed\.jsonl$/.exec(name)?.[1];
      return place ? events(readFileSync(join(FOLDER, name), 'utf8')).map((e) => ({ ...e, place })) : [];
    }).sort((a, b) => byName(a.when, b.when));
    const all = found.length ? found : madeUp();
    const [everyone, places] = [[...new Set(all.map((e) => e.who))].slice(0, 40), [...new Set(all.map((e) => e.place))]];
    const asked = everyone.flatMap((me, k) => [0, 1].map((posted) => ({
      me, names: [tradeOf(me)], follows: places.filter((_, i) => i % 3 === k % 3), told: all.filter((_, i) => i % 7 === k % 7).map((e) => e.id), togetherAt: 5000, now: 5000 + 600 * (k % 3), posted: !!posted, all: k % 4 === 0,
    })));
    const mine = asked.map((a) => [due(all, { ...a, told: new Set(a.told) }), unopened(all, a.me, a.told).map((e) => e.id)]);
    expect(mine).toEqual(python(`from greenlight.core import feed, told
events = [e for page, place in given['pages'] for e in feed.parse(page, place)]
def one(a):
    t = told.due(events, a['me'], a['follows'], a['told'], a['togetherAt'], a['now'], a['names'], a['posted'], None if a['all'] else told.MOST)
    return [{'lines': t.lines, 'ids': t.ids, 'togetherAt': t.together_at}, [e.id for e in told.unopened(events, a['me'], a['told'])]]
out = [one(a) for a in given['asked']]`, { pages: all.map(({ place, ...e }) => [eventLine(e), place]), asked }));
  });
});
