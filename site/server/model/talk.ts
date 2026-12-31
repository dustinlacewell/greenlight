/** Everything said, as one list: the talk column shows the part that is about the chosen thing. */
import { DIR } from '../../shared/folders.ts';
import { splitSaid, type Again } from '../../shared/said.ts';
import type { Entry } from '../../shared/types.ts';
import type { Note } from '../read/notes.ts';
import { expand } from '../media/files.ts';
import { olderBeside } from '../read/beside.ts';
import { link } from './link.ts';
import { voices } from '../../../core/formats/talk.ts';
import { shotsOf, versionedOf } from '../../../core/formats/timeline.ts';
import type { Reader } from '../read/reader.ts';
import type { Sources } from './sources.ts';

const numbered = (a: string[]) => a.map((x, i) => `${i + 1}. ${x}`).join('\n');

function talkPages(root: string, r: Reader, src: Sources): Entry[] {
  const places = shotsOf(src.timeline).flatMap((s) => s.where);
  const found = new Map([...places, DIR.areas, ...olderBeside()]
    .flatMap((p) => expand(root, p, (n) => /(^|\/)talk\.md$/.test(n))).map((f) => [f.path, f]));
  return [...found.values()].flatMap(({ path, mtime }) => {
    const said = voices(r.text(path));
    return said.map((s, i): Entry => ({
      id: `talk:${path}:${i}`, kind: 'maker', who: s.who, ts: mtime - (said.length - 1 - i) * 1000, when: s.time, body: s.body,
      links: link(src.timeline, { source: path }),
    }));
  });
}

/** Their own words of a line, where they can be gone on with. A line that took something back has none. */
function own(n: Note): { again?: Again } {
  const { said } = splitSaid(n.words);
  return said && !n.words.startsWith('Took back: ') ? { again: { page: 'notes', when: n.when, key: n.id, said, writing: n.writing } } : {};
}

export function talk(root: string, r: Reader, src: Sources): Entry[] {
  const t = src.timeline;
  const ids = new Set([...t.sections.flatMap((s) => [s.id, ...s.scenes.map((c) => c.id)]), ...versionedOf(t).map((x) => x.id)]);
  const shown = src.sent.map((s, i): Entry => ({
    id: `sent:${s.at}:${i}`, kind: 'shown', who: 'director', ts: s.ts, when: s.at, body: s.note, file: s.file,
    links: link(t, { file: s.file, text: s.note }),
  }));
  const verdicts = src.verdicts.map((v, i): Entry => ({
    id: `verdict:${v.kind}:${i}:${v.title}`, kind: 'patron', who: 'patron', ts: v.ts, when: v.when, title: v.title,
    body: v.words, pictures: v.pictures, grade: v.grade, came: v.came, file: v.file, links: link(t, { file: v.file, text: v.title, kind: v.kind }),
    ...(v.typed && v.file ? { again: { page: v.kind, when: v.when, key: v.file, said: v.words, writing: v.writing } } : {}),
  }));
  const gates = src.gates.map((g, i): Entry => ({
    id: `gate:${g.at}:${g.gate}:${g.name}:${i}`, kind: 'director', who: 'director', ts: g.ts, when: g.at,
    title: `${g.gate} gate, ${g.name}: ${g.isOpen ? 'open' : 'shut'}`, body: numbered(g.answers),
    links: link(t, { file: g.name.includes('/') ? g.name : undefined, source: g.name, text: g.answers.join(' ') }),
  }));
  const lookbacks = src.lookbacks.map((l): Entry => ({
    id: `back:${l.name}`, kind: 'maker', who: l.who, ts: l.mtime, when: '', title: `Look back: ${l.what}`, body: l.body,
    links: link(t, { source: l.path, text: `${l.what} ${l.body}` }),
  }));
  const notes = src.notes.map((n, i): Entry => ({
    id: `note:${n.when}:${i}`, kind: 'patron', who: 'patron', ts: n.ts, when: n.when, body: n.words, pictures: n.pictures,
    // A note on a file that names no thing is about the thing the file belongs to.
    links: ids.has(n.id) ? [n.id] : n.file ? link(t, { file: n.file }) : [],
    note: { second: n.second, x: n.x, y: n.y, file: n.file, files: n.files, done: n.done, answer: n.answer, answered: n.answered, finished: n.finished, before: n.before, marked: n.marked, ...(ids.has(n.id) || n.id === 'film' ? {} : { on: n.id }) },
    ...own(n),
  }));
  return [...shown, ...verdicts, ...gates, ...lookbacks, ...notes, ...talkPages(root, r, src)].sort((a, b) => b.ts - a.ts);
}
