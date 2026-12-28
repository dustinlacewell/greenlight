"""Close an open line: a note of the patron, a verdict nobody answered, or a request of another department.

    greenlight answer                        every open line with its sign
    greenlight answer SIGN "what came of it"

To a department's request the answer begins with `changed: FILE`, `refused: why`, `waits: on whom` or `let go: why`."""
from greenlight.commands._open_lines import open_lines
from greenlight.core.pages import one_line
from greenlight.disk import Refusal


def arguments(parser):
    parser.add_argument('sign', nargs='?')
    parser.add_argument('words', nargs='?', default='')


def run(production, args):
    lines = open_lines(production)
    if not args.sign:
        print(*(map(str, lines) if lines else ['Nothing waits for an answer.']), sep='\n')
        return 0
    hits = [x for x in lines if x.sign == args.sign]
    if len(hits) != 1:
        raise Refusal(f'No open line has the sign {args.sign}.' if not hits else f'{len(hits)} lines have the sign {args.sign}; answer the older one by hand.')
    words = one_line(args.words)
    if not words:
        raise Refusal('What came of it? greenlight answer SIGN "..."')
    hits[0].close(words)
    print('answered:', hits[0].text[:100])
