/** vision/questions.md: written by `greenlight ask`, the answer written beside it by the site (docs/formats/questions.md). Pure. */
import { fieldsOf, frontMatter } from './pages.ts';
import type { Read } from './text.ts';

/** `first`, `second`: after " | " a short line that says what the answer means. `answer`: with its time, as the site wrote it. */
export interface Question { sign: string; at: string; question: string; first: string; second: string; pick: 1 | 2; about: string; picture?: string; answer?: string }

const HEAD = /^## (\d{4}-\d\d-\d\d \d\d:\d\d) \| (q-[\w-]+)\s*$/;

export function readQuestions(page: string): Read<Question> {
  const out: Read<Question> = { items: [], bad: [] };
  for (const block of frontMatter(page).body.split(/^(?=## )/m).filter((b) => b.startsWith('## '))) {
    const [title = '', ...rest] = block.split('\n');
    const head = HEAD.exec(title);
    const has = fieldsOf(rest);
    if (!head || !has['question'] || !has['first'] || !has['second']) {
      out.bad.push(`questions.md: a question is not in its shape: ${title.slice(0, 50)}`);
      continue;
    }
    out.items.push({
      sign: head[2], at: head[1], question: has['question'], first: has['first'], second: has['second'], pick: has['our pick'] === '2' ? 2 : 1, about: has['about'] ?? '',
      picture: /^`([^`]+)`/.exec(has['picture'] ?? '')?.[1], answer: has['answer'] || undefined,
    });
  }
  return out;
}
/** Newest first. */
export const questions = (page: string): Question[] => readQuestions(page).items;

export const questionText = (q: Question): string => [
  `## ${q.at} | ${q.sign}`, `- **question:** ${q.question}`, `- **first:** ${q.first}`, `- **second:** ${q.second}`, `- **our pick:** ${q.pick}`, `- **about:** ${q.about}`,
  ...(q.picture ? [`- **picture:** \`${q.picture}\``] : []),
].join('\n') + '\n';

/** The page with their answer written under this question; an earlier answer of it is replaced. `pictures`: the marks of those they sent with it. */
export function withAnswer(page: string, sign: string, answer: string, pictures = ''): string {
  return page.split(/^(?=## )/m).map((block) => {
    if (HEAD.exec(block.split('\n')[0])?.[2] !== sign) return block;
    const lines = block.replace(/\n+$/, '').split('\n').filter((l) => !/^- \*\*(?:answer|pictures):\*\*/.test(l));
    return `${lines.join('\n')}\n- **answer:** ${answer}${pictures && `\n- **pictures:**${pictures}`}\n\n`;
  }).join('');
}
