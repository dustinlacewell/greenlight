"""Put a question to the patron, with two answers to press.

    greenlight ask "Does the sea come back at the end?" "Never" "Yes, in the last picture" --pick 1 --about film
    greenlight ask                    questions that wait, and answers that came

Ask about taste and about the idea. Decide staffing, tools and retries yourself."""
import secrets

from greenlight.core import notes, verdicts
from greenlight.core.pages import one_line, top
from greenlight.disk import TEXT, Refusal, change_page, read

TITLE = top('questions put to the patron, newest first, each with their answer', 'argued', 'recorded', 'written by greenlight as it happened', 'Questions')


def arguments(parser):
    parser.add_argument('question', nargs='?')
    parser.add_argument('first', nargs='?')
    parser.add_argument('second', nargs='?')
    parser.add_argument('--pick', type=int, choices=(1, 2), help='what you would do yourself')
    parser.add_argument('--about', default='film', help='film, AREA or AREA/PIECE')
    parser.add_argument('--picture', default='')


def run(production, args):
    if not args.question:
        for name, asked, answer in notes.questions(read(production.questions)):
            print(f'{name}  {asked}  {answer or "(waits)"}')
        return 0
    if not (args.first and args.second and args.pick):
        raise Refusal('A question has two answers, and you say which you would pick: greenlight ask "?" "one" "two" --pick 1')
    about = args.about if args.about == 'film' else production.place(args.about)
    picture = production.file(args.picture)[1] if args.picture else ''
    entry = notes.question(production.now(), secrets.token_hex(4), *map(one_line, (args.question, args.first, args.second)), args.pick, about, picture)
    change_page(production.questions, TEXT, lambda text: verdicts.put_on_top(text or TITLE, entry))
    print(f'It lies before {production.patron}. Go on with your own pick until they answer.')
