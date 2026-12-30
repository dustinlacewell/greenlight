/** vision/questions.md as the site shows it: written by `greenlight ask`, answered here. Pure. */
import { readQuestions as entriesOf, type Question as Entry } from '../../../core/formats/questions.ts';
import type { Read } from '../../../core/formats/text.ts';
import { stamp } from '../../../core/formats/times.ts';
import { ID } from '../../shared/folders.ts';

export interface Question {
  id: string;
  ts: number;
  question: string;
  /** the two answers; after " | " a short line that says what the answer means */
  answers: { text: string; more?: string }[];
  ours: 1 | 2;
  about: string;
  picture?: string;
  /** when they answered; no `choice`: in words, with neither picked */
  answered?: { choice?: 1 | 2; ts: number };
}

const optionOf = (line: string) => {
  const [text, ...more] = line.split(' | ');
  return { text: text.trim(), ...(more.length ? { more: more.join(' | ').trim() } : {}) };
};
function answered(line = ''): Pick<Question, 'answered'> {
  const said = /^([12]|in words)\b.*\((\d{4}-\d\d-\d\d \d\d:\d\d)\)$/.exec(line);
  return said ? { answered: { ...(said[1] === 'in words' ? {} : { choice: Number(said[1]) as 1 | 2 }), ts: stamp(said[2]) } } : {};
}
const questionOf = (q: Entry): Question => ({
  id: q.sign, ts: stamp(q.at), question: q.question, answers: [optionOf(q.first), optionOf(q.second)], ours: q.pick, about: ID.test(q.about) ? q.about : 'film',
  picture: q.picture, ...answered(q.answer),
});

export function readQuestions(text: string): Read<Question> {
  const { items, bad } = entriesOf(text);
  return { items: items.map(questionOf), bad };
}
