"""Show the others on a piece what you made, comment on theirs, and hear what they said to you.

    greenlight feed post AREA/PIECE WHO KIND FILE "one sentence" [--touches DEPARTMENT,...] [--asks "..."]
                                                               KIND: previz test study question take. FILE: - for none.
                                                               The sentence says what is different now
    greenlight feed comment WHO ID "words" [--at SECOND]        under the post ID; --to COMMENT-ID answers a comment
    greenlight feed open WHO ID                                 the post, its file and its comments; they count as read then
    greenlight feed took WHO COMMENT-ID                         this comment changed my work
    greenlight feed waiting WHO [--all]                         what waits for you; --all: everything you never opened
    greenlight feed follow WHO AREA/PIECE                       and `leave`. Who begins on a piece or posts there follows it
    greenlight feed sleep WHO AREA/PIECE ["what I wait for"]    nothing useful to do now: say so and end your turn

Post early: grey boxes and failed tests too. `@NAME` in your words reaches a maker or a department wherever they are.
With GREENLIGHT_ME=NAME in your shell, every greenlight command shows beneath its answer what waits for you."""
from greenlight.commands import _feed, _room
from greenlight.commands.room import put
from greenlight.core import feed, told
from greenlight.core.pages import one_line
from greenlight.disk import Refusal


def arguments(parser):
    does = parser.add_subparsers(dest='does', required=True, metavar='post | comment | open | took | waiting | follow | leave | sleep')

    def way(name, *words):
        one = does.add_parser(name)
        for word in words:
            one.add_argument(word)
        return one
    way('post', 'place', 'who').add_argument('kind', choices=feed.KINDS)
    for word in ('file', 'words'):
        does.choices['post'].add_argument(word)
    does.choices['post'].add_argument('--touches', action='append', default=[], metavar='DEPARTMENT', help='whom it touches; more than once, or with commas')
    does.choices['post'].add_argument('--asks', default='', metavar='WHAT', help='what you ask of them')
    way('sleep', 'who', 'place').add_argument('waits', nargs='?', default='')
    comment = way('comment', 'who', 'id', 'words')
    comment.add_argument('--at', type=float, metavar='SECOND', help='the second of the film you speak of')
    comment.add_argument('--to', default='', metavar='COMMENT-ID', help='the comment you answer')
    way('open', 'who', 'id')
    way('took', 'who', 'id')
    way('waiting', 'who').add_argument('--all', action='store_true')
    way('follow', 'who', 'place')
    way('leave', 'who', 'place')


def run(production, args):
    if args.who == feed.PATRON:
        raise Refusal('Only the patron writes as `patron`, on the site. What they said elsewhere: greenlight verdict, or say it as yourself.')
    _room.as_itself(production, args.who)
    WAYS[args.does](production, args)


def post(production, args):
    place, words = production.somewhere(args.place), one_line(args.words)
    if not feed.judged_by(words):
        raise Refusal(f'One whole sentence, please: what is different now, or what do you want to know? Others decide by it whether to look, and "{words}" is too short.')
    touches = departments(production, args.touches)
    file = '' if args.file == '-' else production.file(args.file)[1]
    e = _feed.add(production, args.who, place, 'post', words, follows=True, kind=args.kind, file=file, touches=touches, asks=one_line(args.asks))
    put(production, production.talk(place), args.who, f'posted {feed.KINDS[args.kind]}{": " + file if file else ""}. {words} ({e.id})')
    print(f'posted: {e.id}')
    show(_feed.hand_over(production, args.who, posted=True))


def departments(production, given):
    named = tuple(dict.fromkeys(name.strip() for one in given for name in one.split(',') if name.strip()))
    there = production.department_names()
    if unknown := [name for name in named if name not in there]:
        raise Refusal(f'No department {", ".join(unknown)}. There are: {", ".join(there)}')
    return named


def sleep(production, args):
    _feed.sleep(production, args.who, production.somewhere(args.place), one_line(args.waits))
    print('Noted: you are asleep. End your turn now. A call by your name or a new film wakes you.')


def comment(production, args):
    events, words = _feed.events(production), one_line(args.words)
    if not words:
        raise Refusal('A comment needs words.')
    under, answers = the_post(events, args.id), args.to
    if not answers and args.id != under.id:
        answers = args.id               # a comment named in place of the post: that is what they answer
    if answers and not any(e.id == answers and e.what == 'comment' and e.of == under.id for e in events):
        raise Refusal(f'There is no comment {answers} under {under.id}. greenlight feed open {args.who} {under.id}')
    e = _feed.add(production, args.who, under.place, 'comment', words, of=under.id, to=answers, at=args.at)
    print(f'{e.id}, under {under.id}')


def the_post(events, name):
    return feed.post_of(events, name) or refuse(f'Nobody posted {name}.')


def refuse(why):
    raise Refusal(why)


def open_(production, args):
    events = _feed.events(production)
    post = the_post(events, args.id)
    under = [e for e in events if e.what == 'comment' and e.of == post.id]
    took = {e.of: e.who for e in events if e.what == 'took'}
    print(f'{post.id}, {post.when[:16].replace("T", " ")}, {post.place}: {post.who} posted {feed.KINDS.get(post.kind, post.kind)}\n{post.words}')
    if post.touches:
        print(f'Touches: {", ".join(post.touches)}')
    if post.asks:
        print(f'Asks: {post.asks}')
    if post.file:
        print(post.file)
    for e in under:
        print(said(e, took.get(e.id)))
    if post.who == args.who and under:
        print(f'Did one of them change your work? greenlight feed took {args.who} COMMENT-ID')
    read = [e.id for e in (post, *under)]
    with _feed.changing(production, args.who) as kept:
        now = int(production.clock().timestamp())
        kept['opened'] = sorted({*kept['opened'], *read})
        kept['told'] = {**dict.fromkeys(read, now), **kept['told']}


def said(e, took):
    second = f' at second {e.at:g}' if e.at is not None else ''
    to = f' to {e.to}' if e.to else ''
    pictures = ''.join(f' {{picture {p}}}' for p in e.pictures)
    return f'- {e.who}{to}{second}: {e.words}{pictures}  [{e.id}]' + (f'  {took} took it' if took else '')


def took(production, args):
    c = next((e for e in _feed.events(production) if e.id == args.id and e.what == 'comment'), None) or refuse(f'There is no comment {args.id}.')
    _feed.add(production, args.who, c.place, 'took', of=c.id)
    print(f'noted: {c.who} changed your work')


def waiting(production, args):
    if args.all:
        kept = _feed.marks(production, args.who)
        lines = told.due(_feed.events(production), args.who, kept['follows'], kept['opened'], 0, 0, kept['names'], posted=True, most=None).lines
    else:
        lines = _feed.hand_over(production, args.who, posted=True)
    show(lines or ['Nothing waits for you.'])


def show(lines):
    if lines:
        print(*lines, sep='\n')


def follow(production, args):
    _feed.follow(production, args.who, production.somewhere(args.place))
    print(f'{args.who} follows {args.place}')


def leave(production, args):
    _feed.leave(production, args.who, args.place.replace('\\', '/').strip('/'))
    print(f'{args.who} no longer follows {args.place}')


WAYS = {'post': post, 'comment': comment, 'open': open_, 'took': took, 'waiting': waiting, 'follow': follow, 'leave': leave, 'sleep': sleep}
