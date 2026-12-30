import { randomBytes } from 'node:crypto';
import { top } from '../../core/formats/pages.ts';
import { questions, questionText } from '../../core/formats/questions.ts';
import { flat } from '../../core/formats/text.ts';
import { clockText } from '../../core/formats/times.ts';
import { putOnTop } from '../../core/formats/verdicts.ts';
import { at, fileNamed, page, placeNamed } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { maybe, oneOf, option } from '../args.ts';
import { command, type Desk } from '../command.ts';

const about = `    greenlight ask "Does the sea come back at the end?" "Never" "Yes, in the last picture" --pick 1 --about film
    greenlight ask                    questions that wait, and answers that came

Ask about taste and about the idea. Decide staffing, tools and retries yourself.`;

const TITLE = top('questions put to the patron, newest first, each with their answer', 'argued', 'recorded', 'written by greenlight as it happened', 'Questions');

export default command({
  about,
  takes: {
    question: maybe(),
    first: maybe(),
    second: maybe(),
    pick: option('what you would do yourself', oneOf(['1', '2'])),
    about: option('film, AREA or AREA/PIECE'),
    picture: option(),
  },
  async run(desk, { question, first, second, pick, about: where = 'film', picture }) {
    if (!question) return list(desk);
    if (!first || !second || !pick) throw new Refused('A question has two answers, and you say which you would pick: greenlight ask "?" "one" "two" --pick 1');
    const p = desk.production;
    const entry = questionText({
      about: where === 'film' ? where : placeNamed(p, where),
      picture: picture ? fileNamed(p, picture, desk.folder) : undefined,
      at: clockText(desk.now()), sign: `q-${randomBytes(4).toString('hex')}`,
      question: flat(question), first: flat(first), second: flat(second), pick: pick === '2' ? 2 : 1,
    });
    await changePage(at(p, p.pages.questions), TEXT, (text) => putOnTop(text || TITLE, entry));
    desk.say(`It lies before ${p.settings.patron}. Go on with your own pick until they answer.`);
  },
});

function list({ production: p, say }: Desk): void {
  for (const q of questions(page(p, p.pages.questions))) say(`${q.sign}  ${q.question}  ${q.answer ?? '(waits)'}`);
}
