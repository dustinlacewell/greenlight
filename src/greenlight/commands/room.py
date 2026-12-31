"""The talk of all departments about one piece, or about a whole area. Everybody hears everything.

    greenlight room AREA/PIECE say WHO "..."       one idea a turn; `light: ...` in it calls the light department
    greenlight room AREA/PIECE hear WHO            what was said since you last heard
    greenlight room AREA/PIECE hear WHO --wait 540 --called    sleeps until somebody calls you, or the director speaks
    greenlight room AREA/PIECE read                all of it
    greenlight room AREA/PIECE shown               the newest picture or film of each voice"""
import time

from greenlight.commands import _room
from greenlight.core import pages, talk
from greenlight.disk import Refusal, append_line, read, write

LOOK_EVERY = 2


def arguments(parser):
    parser.add_argument('piece', metavar='AREA/PIECE', help='or AREA, or a folder below a piece')
    parser.add_argument('does', choices=('say', 'hear', 'read', 'shown'))
    parser.add_argument('who', nargs='?', help='a department, a job, or director')
    parser.add_argument('words', nargs='?')
    parser.add_argument('--wait', type=float, default=0, metavar='SECONDS')
    parser.add_argument('--called', action='store_true', help='wake only when called by name')


def run(production, args):
    piece = production.somewhere(args.piece)
    page = production.talk(piece)
    if args.does == 'read':
        print(read(page) or 'Nobody has said anything yet.')
    elif args.does == 'shown':
        print(*(f'{who}: {file}' for who, file in talk.shown(read(page)).items()), sep='\n')
    elif not args.who:
        raise Refusal(f'Who are you? greenlight room {piece} {args.does} WHO')
    elif args.does == 'say':
        _room.as_itself(production, args.who)
        say(production, page, args.who, pages.one_line(args.words or ''))
    else:
        return hear(production, piece, args.who, args.wait, args.called)


def say(production, page, who, words):
    if not words:
        raise Refusal('Say something: greenlight room AREA/PIECE say WHO "..."')
    if pages.count(words) > talk.MOST_WORDS and who != 'director':
        raise Refusal(f'{pages.count(words)} words. One idea a turn, {talk.MOST_WORDS} words at most.')
    put(production, page, who, words)
    print(f'said in {production.shown(page)}')


def put(production, page, who, words):
    """A turn, at the end of the talk"""
    day, clock = production.now().split()
    heading = '' if f'# {day}\n' in read(page) else f'# {day}\n\n'
    append_line(page, heading + talk.turn(clock, who, words))


def hear(production, piece, who, wait, called):
    """Prints what is new and remembers how far this voice has heard. Exit code 1: nothing came."""
    page, seen = production.talk(piece), production.heard(piece, who)
    end = time.time() + wait
    while True:
        data = page.read_bytes() if page.exists() else b''
        start = min(int(read(seen).strip() or 0), len(data))
        new = data[start:].decode('utf-8', errors='replace').replace('\r\n', '\n')
        fresh = [t for t in talk.turns(new) if t[1] != who]
        if fresh and (not called or any(talk.speaks_to(who, speaker, words) for _, speaker, words in fresh)):
            write(seen, f'{len(data)}\n')
            print(*(talk.turn(*t).strip() for t in fresh), sep='\n\n')
            return 0
        if time.time() >= end:
            print('Nobody has called you.' if called else 'Nothing new.')
            return 1
        time.sleep(min(LOOK_EVERY, max(.05, end - time.time())))
