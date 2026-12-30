/** vision/questions.md: written by `greenlight ask`, the answer written beside it by the site. Pure. */
import { ID } from '../../shared/folders.ts';
import { frontMatter } from '../../../core/formats/pages.ts';
import { stamp } from '../../../core/formats/times.ts';
import { type Read } from '../../../core/formats/text.ts';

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

const HEAD = /^## (\d{4}-\d\d-\d\d \d\d:\d\d) \| (q-[\w-]+)\s*$/;

const answerOf = (line = '') => {
  const [text, ...more] = line.split(' | ');
  return { text: text.trim(), ...(more.length ? { more: more.join(' | ').trim() } : {}) };
};

export function readQuestions(text: string): Read<Question> {
  const out: Read<Question> = { items: [], bad: [] };
  for (const block of frontMatter(text).body.split(/^(?=## )/m).filter((b) => b.startsWith('## '))) {
    const [title = '', ...rest] = block.split('\n');
    const head = HEAD.exec(title);
    const fields: Record<string, string> = {};
    for (const line of rest) {
      const m = /^- \*\*([^:*]+):\*\* (.*)$/.exec(line);
      if (m) fields[m[1]] = m[2].trim();
    }
    if (!head || !fields['question'] || !fields['first'] || !fields['second']) {
      out.bad.push(`questions.md: a question is not in its shape: ${title.slice(0, 50)}`);
      continue;
    }
    const said = /^([12]|in words)\b.*\((\d{4}-\d\d-\d\d \d\d:\d\d)\)$/.exec(fields['answer'] ?? '');
    out.items.push({
      id: head[2], ts: stamp(head[1]), question: fields['question'], answers: [answerOf(fields['first']), answerOf(fields['second'])],
      ours: fields['our pick'] === '2' ? 2 : 1, about: ID.test(fields['about'] ?? '') ? fields['about'] : 'film',
      picture: /^`([^`]+)`/.exec(fields['picture'] ?? '')?.[1],
      ...(said ? { answered: { ...(said[1] === 'in words' ? {} : { choice: Number(said[1]) as 1 | 2 }), ts: stamp(said[2]) } } : {}),
    });
  }
  return out;
}

/** `pictures`: the marks of those they sent with it. */
/** The page with their answer written under the question `id`; an earlier answer of that question is replaced. */
export function withAnswer(text: string, id: string, line: string, pictures = ''): string {
  return text.split(/^(?=## )/m).map((block) => {
    if (HEAD.exec(block.split('\n')[0])?.[2] !== id) return block;
    const lines = block.replace(/\n+$/, '').split('\n').filter((l) => !/^- \*\*(?:answer|pictures):\*\*/.test(l));
    return `${lines.join('\n')}\n- **answer:** ${line}${pictures && `\n- **pictures:**${pictures}`}\n\n`;
  }).join('');
}
